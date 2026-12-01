import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { MDP, ORIGINE, WEBP, morceau, preparer } from './outils.js'

let t
before(async () => (t = await preparer()))
after(() => t.fermer())

test('contrôle de santé : JSON, sans cookie ni origine', async () => {
  const r = await t.app.inject('/api/sante')
  assert.equal(r.statusCode, 200)
  assert.deepEqual(r.json(), { etat: 'ok' })
})

test('inscription : invitation obligatoire et exacte', async () => {
  const n = t.nouveau()
  for (const invitation of [undefined, '', 'faux', 42, ['code-des-tests']]) {
    const r = await n.inscrire('sans@exemple.fr', { invitation })
    assert.equal(r.statut, 403)
    assert.equal(r.corps.erreur, 'auth.erreurs.invitation')
  }
  assert.equal(await t.base('utilisateurs').where({ email: 'sans@exemple.fr' }).first(), undefined)
})

test('inscription : e-mail et mot de passe vérifiés', async () => {
  const n = t.nouveau()
  assert.equal((await n.inscrire('pas-un-email')).corps.erreur, 'auth.erreurs.emailInvalide')
  assert.equal((await n.inscrire('a@b.fr', { motDePasse: 'court' })).corps.erreur, 'auth.erreurs.motDePasseCourt')
  assert.equal((await n.inscrire('a@b.fr', { motDePasse: 'x'.repeat(201) })).corps.erreur, 'auth.erreurs.motDePasseLong')
})

test('inscription, session, cookie protégé, aucun secret renvoyé', async () => {
  const n = t.nouveau()
  const r = await n.inscrire('  Alice@Exemple.fr ')
  assert.equal(r.statut, 200)
  assert.equal(r.corps.utilisateur.email, 'alice@exemple.fr')
  assert.equal(r.corps.utilisateur.username, null)
  assert.equal(r.corps.utilisateur.estPublic, false)
  assert.ok(!JSON.stringify(r.corps).includes('argon2'))
  const c = r.cookies[0]
  assert.equal(c.httpOnly, true)
  assert.equal(c.sameSite, 'Lax')
  // La base garde l'empreinte du jeton, pas le jeton.
  const s = await t.base('sessions').first()
  assert.notEqual(s.id, c.value)
  const u = await t.base('utilisateurs').where({ email: 'alice@exemple.fr' }).first()
  assert.match(u.mot_de_passe, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/)
  assert.equal((await n.appel('GET', '/session')).corps.utilisateur.id, u.id)
  assert.equal((await t.nouveau().inscrire('ALICE@exemple.fr')).corps.erreur, 'auth.erreurs.emailPris')
})

test('connexion : même réponse si le compte n’existe pas', async () => {
  const n = t.nouveau()
  const a = await n.appel('POST', '/connexion', { email: 'alice@exemple.fr', motDePasse: 'mauvais-mot' })
  const b = await n.appel('POST', '/connexion', { email: 'inconnu@exemple.fr', motDePasse: 'mauvais-mot' })
  assert.deepEqual([a.statut, a.corps], [b.statut, b.corps])
  assert.equal(a.statut, 401)
  assert.equal((await n.appel('POST', '/connexion', { email: 'alice@exemple.fr', motDePasse: MDP })).statut, 200)
})

test('déconnexion : l’ancien cookie ne fonctionne plus', async () => {
  const n = t.nouveau()
  await n.appel('POST', '/connexion', { email: 'alice@exemple.fr', motDePasse: MDP })
  const ancien = { ...n.cookies }
  assert.equal((await n.appel('POST', '/deconnexion')).statut, 204)
  n.cookies = ancien
  assert.equal((await n.appel('GET', '/session')).corps.utilisateur, null)
  assert.equal((await n.appel('GET', '/listes')).statut, 401)
})

test('session expirée : refusée', async () => {
  const n = t.nouveau()
  await n.appel('POST', '/connexion', { email: 'alice@exemple.fr', motDePasse: MDP })
  assert.equal((await n.appel('GET', '/listes')).statut, 200)
  await t.base('sessions').update({ expire_le: new Date(Date.now() - 1000) })
  assert.equal((await n.appel('GET', '/listes')).statut, 401)
})

test('CSRF : origine et jeton obligatoires pour modifier', async () => {
  const n = t.nouveau()
  await n.inscrire('csrf@exemple.fr')
  const u = '/listes/wantlist/disque-1'
  assert.equal((await n.appel('PUT', u, undefined, { origin: 'https://pirate.exemple' })).corps.erreur, 'erreurs.origine')
  assert.equal((await n.appel('PUT', u, undefined, { origin: null })).corps.erreur, 'erreurs.origine')
  assert.equal((await n.appel('PUT', u, undefined, { origin: ORIGINE + '.pirate.exemple' })).corps.erreur, 'erreurs.origine')
  assert.equal((await n.appel('PUT', u, undefined, { 'x-csrf-token': null })).corps.erreur, 'erreurs.csrf')
  assert.equal((await n.appel('PUT', u, undefined, { 'x-csrf-token': 'f'.repeat(64) })).corps.erreur, 'erreurs.csrf')
  const autre = t.nouveau()
  await autre.inscrire('csrf2@exemple.fr')
  assert.equal((await n.appel('PUT', u, undefined, { 'x-csrf-token': autre.csrf })).corps.erreur, 'erreurs.csrf')
  assert.equal((await n.appel('GET', '/listes')).corps.wantlist.length, 0)
  assert.equal((await n.appel('PUT', u)).statut, 200)
})

test('username : règles, unicité sans casse, course entre deux membres', async () => {
  const a = t.nouveau()
  const b = t.nouveau()
  await a.inscrire('u1@exemple.fr')
  await b.inscrire('u2@exemple.fr')
  const dit = async (nom) => (await a.appel('GET', '/usernames/' + encodeURIComponent(nom))).corps.code
  assert.equal(await dit('ab'), 'username.etats.tropCourt')
  assert.equal(await dit('a'.repeat(21)), 'username.etats.tropLong')
  assert.equal(await dit('é-bizarre'), 'username.etats.caracteres')
  assert.equal(await dit('Moodio'), 'username.etats.reserve')
  assert.equal(await dit('digger'), 'username.etats.disponible')
  const r = await Promise.all([a, b].map((n) => n.appel('PUT', '/profil/username', { username: 'Digger' })))
  assert.deepEqual(r.map((x) => x.statut).sort(), [200, 409])
  assert.equal(await dit('DIGGER'), r[0].statut === 200 ? 'username.etats.actuel' : 'username.etats.pris')
})

test('username passé : noms génériques distincts, même en même temps', async () => {
  const ns = await Promise.all([1, 2, 3].map(async (i) => {
    const n = t.nouveau()
    await n.inscrire(`generique${i}@exemple.fr`)
    return n
  }))
  const noms = (await Promise.all(ns.map((n) => n.appel('POST', '/profil/username/passer')))).map((r) => r.corps.utilisateur.username)
  assert.equal(new Set(noms).size, 3)
  for (const nom of noms) assert.match(nom, /^username\d{2}$/)
})

test('mot de passe : changement, et autres appareils déconnectés', async () => {
  const a = t.nouveau()
  const b = t.nouveau()
  await a.inscrire('mdp@exemple.fr')
  await b.appel('POST', '/connexion', { email: 'mdp@exemple.fr', motDePasse: MDP })
  assert.equal((await a.appel('PUT', '/profil/mot-de-passe', { ancien: 'faux', nouveau: 'nouveau-mot-de-passe' })).corps.erreur, 'auth.erreurs.ancienIncorrect')
  assert.equal((await a.appel('PUT', '/profil/mot-de-passe', { ancien: MDP, nouveau: 'court' })).corps.erreur, 'auth.erreurs.motDePasseCourt')
  assert.equal((await a.appel('PUT', '/profil/mot-de-passe', { ancien: MDP, nouveau: 'nouveau-mot-de-passe' })).statut, 200)
  assert.ok((await a.appel('GET', '/session')).corps.utilisateur)
  assert.equal((await b.appel('GET', '/session')).corps.utilisateur, null)
  assert.equal((await t.nouveau().appel('POST', '/connexion', { email: 'mdp@exemple.fr', motDePasse: MDP })).statut, 401)
})

test('photo : vraies petites images seulement, visibles selon le profil', async () => {
  const a = t.nouveau()
  await a.inscrire('photo@exemple.fr')
  const envoyer = (octets, type = 'image/webp') => a.appel('PUT', '/profil/photo', octets, { 'content-type': type })
  assert.equal((await envoyer(Buffer.from('<svg onload=alert(1)>'))).statut, 400)
  assert.equal((await envoyer(Buffer.from('<html>'), 'text/html')).statut, 415)
  assert.equal((await envoyer(Buffer.alloc(600 * 1024, 1))).statut, 413)
  // Image qui se prétend immense (16 384 px) dans un petit fichier
  const geante = Buffer.from(WEBP)
  geante.writeUInt32LE(0x0fffffff, 21)
  assert.equal((await envoyer(geante)).statut, 400)

  const un = (await envoyer(WEBP)).corps.utilisateur.photo
  assert.match(un, /^\/api\/photos\/[0-9a-f]{32}\.webp$/)
  const chemin = un.replace('/api', '')
  const visiteur = t.nouveau()
  assert.equal((await a.appel('GET', chemin)).statut, 200)
  assert.equal((await visiteur.appel('GET', chemin)).statut, 404) // profil privé
  await a.appel('PATCH', '/profil', { estPublic: true })
  const vue = await visiteur.appel('GET', chemin)
  assert.equal(vue.statut, 200)
  assert.equal(vue.entetes['content-type'], 'image/webp')
  assert.equal(vue.entetes['x-content-type-options'], 'nosniff')
  assert.ok(vue.corps.equals(WEBP))
  for (const mauvais of ['..%2f..%2fetc%2fpasswd', 'a.webp', '.env']) assert.equal((await visiteur.appel('GET', '/photos/' + mauvais)).statut, 404)

  await envoyer(WEBP)
  assert.equal(readdirSync(t.dossier).length, 1) // l'ancienne est supprimée
  assert.equal((await a.appel('DELETE', '/profil/photo')).corps.utilisateur.photo, null)
  assert.equal(readdirSync(t.dossier).length, 0)
})

test('suppression : plus rien en base ni sur le disque ; export avant', async () => {
  const a = t.nouveau()
  const { id } = (await a.inscrire('fin@exemple.fr')).corps.utilisateur
  await a.appel('PUT', '/profil/photo', WEBP, { 'content-type': 'image/webp' })
  await a.appel('PUT', '/listes/collection/disque-1')
  await a.appel('POST', '/playlists', { nom: 'Ma liste', morceaux: [morceau(1)] })
  await a.appel('PUT', '/videos?morceau=x:1', { videoId: 'FGBhQbmPwH8' })
  const e = (await a.appel('GET', '/compte/export')).corps
  assert.equal(e.compte.email, 'fin@exemple.fr')
  assert.equal(e.playlists[0].morceaux.length, 1)
  assert.equal(e.videosProposees.length, 1)
  assert.equal((await a.appel('DELETE', '/compte')).statut, 204)
  assert.equal((await a.appel('GET', '/session')).corps.utilisateur, null)
  for (const [table, colonne] of [['utilisateurs', 'id'], ['sessions', 'utilisateur_id'], ['listes_disques', 'utilisateur_id'], ['playlists', 'proprietaire_id'], ['videos_proposees', 'utilisateur_id']]) {
    assert.equal((await t.base(table).where(colonne, id)).length, 0, table)
  }
  assert.equal((await t.base('playlist_morceaux')).length, 0)
  assert.equal(readdirSync(t.dossier).length, 0)
})

test('demandes mal formées : refusées sans détail', async () => {
  const n = t.nouveau()
  await n.inscrire('forme@exemple.fr')
  const json = { 'content-type': 'application/json' }
  assert.deepEqual((await n.appel('PATCH', '/profil', '{pas du json', json)).corps, { erreur: 'erreurs.requete' })
  for (const estPublic of ['oui', 1, null, {}]) assert.equal((await n.appel('PATCH', '/profil', { estPublic })).statut, 400)
  assert.equal((await n.appel('POST', '/connexion', { email: { $ne: 1 }, motDePasse: [] })).statut, 400)
  assert.equal((await n.appel('POST', '/connexion', 'null', json)).statut, 400)
  assert.equal((await n.appel('GET', '/nimporte/quoi')).statut, 404)
  const injection = await n.appel('POST', '/connexion', { email: "a'or'1'='1@b.fr", motDePasse: "' OR 1=1 -- " })
  assert.equal(injection.statut, 401)
})
