'use strict';
// Outil d'exploitation réel : aucune migration applicative et aucun reset intégrés.
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const { createWriteStream } = require('node:fs');
const { createGzip } = require('node:zlib');
const { pipeline } = require('node:stream/promises');
const config = require('./knexfile.cjs').production;
const createKnex = require('knex');
const MIN_FREE = 1073741824;
function positiveInteger(name, fallback) {
  const text = process.env[name] || String(fallback);
  const n = Number(text);
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(n) || n < 1) throw new Error('InvalidMigrationConfiguration');
  return n;
}

async function snapshot(folder, databaseBytes = 0) {
  const free = await fs.statfs(folder);
  if (Number(free.bavail) * Number(free.bsize) < Math.max(MIN_FREE, positiveInteger('MIGRATION_MIN_FREE_BYTES', MIN_FREE), databaseBytes * 2)) {
    throw new Error('InsufficientBackupSpace');
  }
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const name = `before-migrate-${stamp}-${crypto.randomBytes(4).toString('hex')}.sql.gz`;
  const target = path.join(folder, name);
  const partial = target + '.partial';
  const c = config.connection;
  const child = spawn(process.env.MYSQLDUMP_BIN || 'mysqldump', [
    `--host=${c.host}`, `--port=${c.port}`, `--user=${c.user}`,
    '--single-transaction', '--quick', '--skip-lock-tables', '--no-tablespaces',
    '--routines', '--triggers', '--events', '--set-gtid-purged=OFF',
    '--default-character-set=utf8mb4', c.database,
  ], { env: { ...process.env, MYSQL_PWD: c.password }, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stderr.resume(); // Ne jamais recopier des diagnostics pouvant contenir des valeurs SQL.
  const exited = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', code => code === 0 ? resolve() : reject(new Error('BackupCommandFailed')));
  });
  try {
    await Promise.all([exited, pipeline(child.stdout, createGzip(), createWriteStream(partial, { flags: 'wx', mode: 0o600 }))]);
    if ((await fs.stat(partial)).size === 0) throw new Error('EmptyBackup');
    await fs.rename(partial, target);
    console.log('Sauvegarde préalable terminée : ' + name);
    return target;
  } catch (error) {
    child.kill('SIGTERM');
    await fs.unlink(partial).catch(() => {});
    throw error;
  }
}

async function main() {
  const production = process.env.NODE_ENV === 'production';
  const keep = positiveInteger('MIGRATION_BACKUP_KEEP', 7);
  if (config.connection.user === 'root') throw new Error('RootDatabaseUserForbidden');
  if (production && config.connection.database !== 'data_music') throw new Error('UnexpectedProductionDatabase');
  const directory = config.migrations.directory;
  const files = (await fs.readdir(directory)).filter(f => f.endsWith('.cjs')).sort();
  if (!files.length) throw new Error('NoApplicationMigrations');
  const folder = path.resolve(process.env.MIGRATION_BACKUP_DIR || '/app/storage/migration-backups');
  await fs.mkdir(folder, { recursive: true, mode: 0o700 });
  if (production) {
    const mounts = await fs.readFile('/proc/self/mountinfo', 'utf8');
    if (!mounts.split('\n').some(line => line.split(' ')[4] === folder)) throw new Error('PersistentBackupMountRequired');
  }
  const hash = crypto.createHash('sha256');
  for (const file of files) hash.update(file).update(await fs.readFile(path.join(directory, file)));
  const fingerprint = hash.digest('hex');
  const marker = path.join(folder, '.migration-failure.json');
  let previous;
  try { previous = JSON.parse(await fs.readFile(marker, 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  if (previous?.fingerprint === fingerprint) throw new Error('UnchangedFailedMigrationsBlocked');
  const db = createKnex(config);
  let connection;
  let applying = false;
  try {
    connection = await db.client.acquireConnection();
    const [rows] = await db.raw('SELECT GET_LOCK(?, 60) AS acquired', ['moodio:migrations']).connection(connection);
    if (rows[0].acquired !== 1) throw new Error('MigrationLockUnavailable');
    const [, pending] = await db.migrate.list();
    if (pending.length) {
      const [sizes] = await db.raw('SELECT COALESCE(SUM(DATA_LENGTH + INDEX_LENGTH), 0) AS bytes FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?', [config.connection.database]);
      const currentSnapshot = await snapshot(folder, Number(sizes[0].bytes)); // Toutes les migrations sont couvertes.
      applying = true;
      await db.migrate.latest();
      applying = false;
      console.log('Migrations appliquées : ' + pending.length);
      await fs.unlink(marker).catch(error => { if (error.code !== 'ENOENT') throw error; });
      const backups = (await fs.readdir(folder)).filter(f => /^before-migrate-\d{8}T\d{6}Z-[a-f0-9]{8}\.sql\.gz$/.test(f) && path.join(folder, f) !== currentSnapshot).sort().reverse();
      for (const old of backups.slice(keep - 1)) await fs.unlink(path.join(folder, old));
    } else {
      console.log('Schéma déjà à jour.');
    }
  } catch (error) {
    if (applying) await fs.writeFile(marker, JSON.stringify({ fingerprint, failedAt: new Date().toISOString(), code: error.code || error.name }), { mode: 0o600 });
    throw error;
  } finally {
    if (connection) {
      await db.raw('SELECT RELEASE_LOCK(?)', ['moodio:migrations']).connection(connection).catch(() => {});
      await db.client.releaseConnection(connection);
    }
    await db.destroy();
  }
}
module.exports = { snapshot };
if (require.main === module) main().catch(error => {
  const safe = new Set(['InvalidMigrationConfiguration','InsufficientBackupSpace','EmptyBackup','BackupCommandFailed','RootDatabaseUserForbidden','UnexpectedProductionDatabase','NoApplicationMigrations','PersistentBackupMountRequired','UnchangedFailedMigrationsBlocked','MigrationLockUnavailable']);
  const reason = /^[A-Z0-9_]+$/.test(error.code || '') ? error.code : (safe.has(error.message) ? error.message : error.name);
  console.error('Démarrage bloqué : migration ou sauvegarde impossible (' + reason + ').');
  process.exitCode = 1;
});
