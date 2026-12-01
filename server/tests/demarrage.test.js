// Réglages, limites de tentatives et refus de démarrer.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { ENV, MDP, preparer } from './outils.js'
import { lireConfig } from '../src/config.js'
import { migrationsEnAttente, ouvrirBase } from '../src/base.js'

test('réglages : refus si manquants ou dangereux', () => {
  assert.throws(() => lireConfig({ ...ENV, SESSION_SECRET: '' }), /SESSION_SECRET/)
  assert.throws(() => lireConfig({ ...ENV, SESSION_SECRET: 'court' }), /32/)
  assert.throws(() => lireConfig({ ...ENV, CSRF_SECRET: ENV.SESSION_SECRET }), /différents/)
  assert.throws(() => lireConfig({ ...ENV, NODE_ENV: 'production', SESSION_COOKIE_SECURE: 'false' }), /SECURE/)
  assert.throws(() => lireConfig({ ...ENV, SESSION_COOKIE_SAME_SITE: 'none' }), /SAME_SITE/)
  assert.equal(lireConfig({ ...ENV, NODE_ENV: 'production' }).session.securise, true)
})

test('sans INVITATION_CODE : inscriptions fermées, même avec un code vide', async () => {
  const t = await preparer({ INVITATION_CODE: '  ' })
  const r = await t.nouveau().inscrire('x@exemple.fr', { invitation: '' })
  assert.deepEqual([r.statut, r.corps.erreur], [403, 'auth.erreurs.inscriptionFermee'])
  await t.fermer()
})

test('production : cookie Secure', async () => {
  const t = await preparer({ NODE_ENV: 'production' })
  const r = await t.nouveau().inscrire('x@exemple.fr')
  assert.equal(r.cookies[0].secure, true)
  await t.fermer()
})

test('tentatives limitées, même envoyées en même temps', async () => {
  const t = await preparer({ LIMITE_CONNEXION_COMPTE: '3' })
  await t.nouveau().inscrire('cible@exemple.fr')
  const essai = (motDePasse, remoteAddress = '10.0.0.1') =>
    t.app.inject({ method: 'POST', url: '/api/connexion', headers: { origin: ENV.PUBLIC_URL }, payload: { email: 'cible@exemple.fr', motDePasse }, remoteAddress })
  const codes = (await Promise.all([1, 2, 3, 4, 5].map((i) => essai('faux' + i)))).map((r) => r.statusCode).sort()
  assert.deepEqual(codes, [401, 401, 401, 429, 429])
  assert.equal((await essai(MDP)).statusCode, 429)
  // Le vrai membre, depuis une autre adresse, n'est pas bloqué.
  assert.equal((await essai(MDP, '10.0.0.2')).statusCode, 200)
  await t.fermer()
})

test('essais de codes d’invitation limités', async () => {
  const t = await preparer({ LIMITE_CONNEXION_ADRESSE: '3' })
  const n = t.nouveau()
  const codes = []
  for (let i = 0; i < 5; i += 1) codes.push((await n.inscrire('x@exemple.fr', { invitation: 'faux' + i })).statut)
  assert.deepEqual(codes, [403, 403, 403, 429, 429])
  await t.fermer()
})

test('adresse du visiteur : un en-tête inventé ne contourne pas la limite', async () => {
  const t = await preparer({ LIMITE_CONNEXION_ADRESSE: '2', TRUST_PROXY: '1' })
  const codes = []
  for (let i = 0; i < 4; i += 1) {
    // Le visiteur invente "1.2.3.i" ; le proxy ajoute à la fin la vraie adresse.
    const r = await t.app.inject({ method: 'POST', url: '/api/connexion', headers: { origin: ENV.PUBLIC_URL, 'x-forwarded-for': `1.2.3.${i}, 9.9.9.9` }, payload: { email: 'x@exemple.fr', motDePasse: 'faux' } })
    codes.push(r.statusCode)
  }
  assert.deepEqual(codes, [401, 401, 429, 429])
  await t.fermer()
})

test('limite générale par minute', async () => {
  const t = await preparer({ LIMITE_PAR_MINUTE: '3' })
  const codes = []
  for (let i = 0; i < 5; i += 1) codes.push((await t.nouveau().appel('GET', '/session')).statut)
  assert.deepEqual(codes, [200, 200, 200, 429, 429])
  assert.equal((await t.app.inject('/api/sante')).statusCode, 200)
  await t.fermer()
})

test('migrations en attente : santé 503 et refus de démarrer', async () => {
  const t = await preparer()
  await t.base.migrate.rollback(undefined, true)
  assert.equal(await migrationsEnAttente(t.base), 1)
  assert.equal((await t.app.inject('/api/sante')).statusCode, 503)
  const r = spawnSync(process.execPath, ['src/index.js'], { cwd: new URL('..', import.meta.url), env: { PATH: process.env.PATH, ...ENV, PORT: '3999' }, encoding: 'utf8', timeout: 20000 })
  assert.equal(r.status, 1)
  assert.match(r.stderr, /Migrations en attente/)
  await t.fermer()
})

test('base inaccessible : refus de démarrer, sans afficher de secret', async () => {
  const r = spawnSync(process.execPath, ['src/index.js'], { cwd: new URL('..', import.meta.url), env: { PATH: process.env.PATH, ...ENV, MYSQL_PASSWORD: 'secret-a-ne-pas-montrer' }, encoding: 'utf8', timeout: 20000 })
  assert.equal(r.status, 1)
  assert.ok(!(r.stderr + r.stdout).includes('secret-a-ne-pas-montrer'))
})

test('relancer les migrations ne change rien', async () => {
  const base = ouvrirBase(lireConfig(ENV))
  await base.migrate.latest()
  const [, fichiers] = await base.migrate.latest()
  assert.equal(fichiers.length, 0)
  await base.destroy()
})
