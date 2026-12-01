'use strict';
const path = require('node:path');
function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Variable requise : ${name}`);
  return value;
}
module.exports = {
  production: {
    client: 'mysql2',
    connection: {
      host: required('MYSQL_HOST'), port: Number(process.env.MYSQL_PORT || 3306),
      user: required('MYSQL_USER'), password: required('MYSQL_PASSWORD'),
      database: required('MYSQL_DATABASE'), charset: 'utf8mb4', timezone: 'Z',
      ssl: { rejectUnauthorized: false }, // chiffré : voir server/src/base.js
    },
    pool: { min: 0, max: Math.max(2, Math.min(Number(process.env.MYSQL_POOL_MAX || 5), 5)) },
    migrations: {
      directory: process.env.MIGRATIONS_DIR || path.resolve(__dirname, '../database/migrations'),
      tableName: 'knex_migrations', loadExtensions: ['.cjs'], disableTransactions: true,
    },
    debug: false, compileSqlOnError: false,
    log: { warn: () => {}, error: () => {}, debug: () => {}, deprecate: () => {} },
  },
};
