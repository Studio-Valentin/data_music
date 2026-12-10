import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { WEBP, morceau, preparer } from './outils.js'
import { peutVoirPlaylist, peutVoirProfil } from '../src/regles/visibilite.js'

let t, lou, max, bob, visiteur
async function membre(email, username, estPublic) {
  const n = t.nouveau()
  await n.inscrire(email)
  await n.appel('PUT', '/profil/username', { username })
  if (estPublic) await n.appel('PATCH', '/profil', { estPublic: true })
  return n
}
before(async () => {
  t = await preparer()
  lou = await membre('lou@exemple.fr', 'vinyl_lou', true)
  max = await membre('max@exemple.fr', 'crate_max', false)
  bob = await membre('bob@exemple.fr', 'bob', true)
  visiteur = t.nouveau()
})
after(() => t.fermer())

test('règles : un abonné accepté voit un profil privé, pas ses playlists privées', () => {
  const prive = { id: 'm', est_public: 0 }
  assert.equal(peutVoirProfil(prive, 'x'), false)
  assert.equal(peutVoirProfil(prive, 'x', true), true)
  assert.equal(peutVoirPlaylist({ proprietaire_id: 'm', est_publique: 1 }, prive, 'x', true), true)
  assert.equal(peutVoirPlaylist({ proprietaire_id: 'm', est_publique: 0 }, prive, 'x', true), false)
  assert.equal(peutVoirPlaylist({ proprietaire_id: 'm', est_publique: 1 }, prive, 'x', false), false)
})

test('recherche : membres connectés seulement, privés signalés, sans photo ni e-mail', async () => {
  await max.appel('PUT', '/profil/photo', WEBP, { 'content-type': 'image/webp' })
  assert.equal((await visiteur.appel('GET', '/membres?q=cr')).statut, 401)
  const r = (await bob.appel('GET', '/membres?q=CRATE')).corps
  assert.deepEqual(r, [{ username: 'crate_max', estPublic: false, photo: null, relation: null }])
  assert.equal((await bob.appel('GET', '/membres?q=bob')).corps.length, 0) // pas soi-même
  // Une seule lettre suffit (« @c » dans la barre de recherche)
  assert.deepEqual((await bob.appel('GET', '/membres?q=' + encodeURIComponent('@c'))).corps.map((m) => m.username), ['crate_max'])
  for (const q of ['', '@', '%', "' OR 1=1", 'x'.repeat(21)]) assert.deepEqual((await bob.appel('GET', '/membres?q=' + encodeURIComponent(q))).corps, [])
  // "_" n'est pas un joker : "o_" ne trouve pas "bob"
  assert.deepEqual((await lou.appel('GET', '/membres?q=b_')).corps, [])
  assert.ok(!JSON.stringify(await lou.appel('GET', '/membres?q=ma')).includes('@exemple.fr'))
})

test('profil public : visible par un visiteur, sans e-mail', async () => {
  await lou.appel('POST', '/playlists', { nom: 'Privée', morceaux: [morceau(1)] })
  const pub = (await lou.appel('POST', '/playlists', { nom: 'Publique', morceaux: [morceau(2)] })).corps
  await lou.appel('PATCH', '/playlists/' + pub.id, { estPublique: true })
  await lou.appel('PUT', '/listes/collection/disque-1')
  const p = (await visiteur.appel('GET', '/membres/Vinyl_Lou')).corps
  assert.equal(p.contenuVisible, true)
  assert.deepEqual(p.playlists.map((x) => x.nom), ['Publique'])
  assert.equal(p.listes.collection.length, 1)
  assert.equal(p.relation, null)
  assert.ok(!JSON.stringify(p).includes('@exemple.fr'))
  assert.equal((await lou.appel('GET', '/membres/vinyl_lou')).corps.relation, 'moi')
  for (const nom of ['inconnu', 'a', '../x', '%25']) assert.equal((await visiteur.appel('GET', '/membres/' + nom)).statut, 404)
})

test('profil privé : demande, contenu caché, puis acceptation', async () => {
  const pub = (await max.appel('POST', '/playlists', { nom: 'Max public', morceaux: [morceau(3)] })).corps
  await max.appel('PATCH', '/playlists/' + pub.id, { estPublique: true })
  await max.appel('PUT', '/listes/wantlist/disque-9')
  const ferme = (await bob.appel('GET', '/membres/crate_max')).corps
  assert.deepEqual([ferme.contenuVisible, ferme.playlists, ferme.listes, ferme.photo], [false, undefined, undefined, null])
  assert.equal((await bob.appel('GET', '/playlists/' + pub.id)).statut, 404)
  assert.equal((await bob.appel('GET', '/membres/crate_max/abonnes')).statut, 403)
  const photo = (await max.appel('GET', '/session')).corps.utilisateur.photo.replace('/api', '')
  assert.equal((await bob.appel('GET', photo)).statut, 404)

  const demande = (await bob.appel('PUT', '/membres/crate_max/abonnement')).corps
  assert.deepEqual([demande.relation, demande.contenuVisible, demande.abonnes], ['en_attente', false, 0])
  assert.equal((await bob.appel('PUT', '/membres/crate_max/abonnement')).statut, 200) // deux fois : rien ne change
  assert.deepEqual((await max.appel('GET', '/abonnements/demandes')).corps.map((d) => d.username), ['bob'])
  assert.equal((await lou.appel('PUT', '/abonnements/demandes/bob')).statut, 404) // pas sa demande
  assert.deepEqual((await max.appel('PUT', '/abonnements/demandes/bob')).corps, [])
  assert.equal((await max.appel('PUT', '/abonnements/demandes/bob')).statut, 404)

  const ouvert = (await bob.appel('GET', '/membres/crate_max')).corps
  assert.deepEqual([ouvert.relation, ouvert.contenuVisible, ouvert.abonnes], ['accepte', true, 1])
  assert.deepEqual(ouvert.playlists.map((x) => x.nom), ['Max public'])
  assert.ok(ouvert.photo)
  assert.equal((await bob.appel('GET', '/playlists/' + pub.id)).statut, 200)
  assert.equal((await bob.appel('GET', photo)).statut, 200)
  assert.equal((await lou.appel('GET', '/playlists/' + pub.id)).statut, 404) // les autres, non
  assert.deepEqual((await bob.appel('GET', '/membres/crate_max/abonnes')).corps.map((m) => m.username), ['bob'])

  // Max retire Bob : il ne voit plus rien
  assert.equal((await max.appel('DELETE', '/abonnes/bob')).statut, 204)
  assert.equal((await bob.appel('GET', '/membres/crate_max')).corps.contenuVisible, false)
})

test('refuser une demande ; profil devenu public : demandes acceptées', async () => {
  await lou.appel('PUT', '/membres/crate_max/abonnement')
  await max.appel('DELETE', '/abonnements/demandes/vinyl_lou')
  assert.equal((await lou.appel('GET', '/membres/crate_max')).corps.relation, null)
  await lou.appel('PUT', '/membres/crate_max/abonnement')
  await bob.appel('PUT', '/membres/crate_max/abonnement')
  await max.appel('PATCH', '/profil', { estPublic: true })
  assert.deepEqual((await max.appel('GET', '/abonnements/demandes')).corps, [])
  assert.equal((await max.appel('GET', '/membres/crate_max')).corps.abonnes, 2)
  await max.appel('PATCH', '/profil', { estPublic: false })
  assert.equal((await lou.appel('GET', '/membres/crate_max')).corps.contenuVisible, true) // déjà accepté : reste abonné
})

test('profil public : abonnement immédiat ; désabonnement ; pas soi-même', async () => {
  assert.equal((await bob.appel('PUT', '/membres/vinyl_lou/abonnement')).corps.relation, 'accepte')
  assert.equal((await lou.appel('GET', '/membres/vinyl_lou')).corps.abonnes, 1)
  assert.deepEqual((await lou.appel('GET', '/membres/vinyl_lou/abonnes')).corps, [{ username: 'bob', estPublic: true, photo: null, relation: null }])
  assert.equal((await bob.appel('GET', '/membres/bob/abonnements')).corps.some((m) => m.username === 'vinyl_lou' && m.relation === 'accepte'), true)
  assert.equal((await bob.appel('DELETE', '/membres/vinyl_lou/abonnement')).corps.relation, null)
  assert.equal((await lou.appel('PUT', '/membres/vinyl_lou/abonnement')).corps.erreur, 'social.erreurs.soiMeme')
  for (const [m, u] of [['PUT', '/membres/vinyl_lou/abonnement'], ['GET', '/abonnements/demandes'], ['DELETE', '/abonnes/bob'], ['GET', '/playlists/suivies']]) {
    assert.equal((await visiteur.appel(m, u)).statut, 401, `${m} ${u}`)
  }
})

test('playlists suivies : synchronisées, puis « indisponibles »', async () => {
  const p = (await lou.appel('POST', '/playlists', { nom: 'À suivre', morceaux: [morceau(1)] })).corps
  const u = '/playlists/' + p.id
  assert.equal((await bob.appel('PUT', u + '/suivi')).statut, 404) // privée
  assert.equal((await lou.appel('PUT', u + '/suivi')).corps.erreur, 'social.erreurs.soiMeme')
  await lou.appel('PATCH', u, { estPublique: true })
  assert.equal((await lou.appel('PUT', u + '/suivi')).corps.erreur, 'social.erreurs.soiMeme')
  assert.deepEqual((await bob.appel('PUT', u + '/suivi')).corps, { suivie: true })
  assert.equal((await bob.appel('GET', u)).corps.suivie, true)
  await lou.appel('POST', u + '/morceaux', { morceaux: [morceau(2)] })
  let s = (await bob.appel('GET', '/playlists/suivies')).corps
  assert.deepEqual([s.length, s[0].disponible, s[0].morceaux.length, s[0].auteur.username], [1, true, 2, 'vinyl_lou'])
  assert.equal((await bob.appel('GET', '/playlists')).corps.some((x) => x.id === p.id), false) // pas dans « mes » playlists
  await lou.appel('PATCH', u, { estPublique: false })
  s = (await bob.appel('GET', '/playlists/suivies')).corps
  assert.deepEqual(s, [{ id: p.id, auteur: { username: 'vinyl_lou' }, disponible: false }])
  assert.equal((await bob.appel('POST', u + '/morceaux', { morceaux: [morceau(5)] })).statut, 404) // jamais modifiable
  await bob.appel('DELETE', u + '/suivi')
  assert.deepEqual((await bob.appel('GET', '/playlists/suivies')).corps, [])
})

test('suppression du compte : abonnements et suivis disparaissent', async () => {
  const p = (await lou.appel('POST', '/playlists', { nom: 'Dernière', morceaux: [morceau(1)] })).corps
  await lou.appel('PATCH', '/playlists/' + p.id, { estPublique: true })
  await bob.appel('PUT', '/playlists/' + p.id + '/suivi')
  await bob.appel('PUT', '/membres/vinyl_lou/abonnement')
  const avant = (await t.base('abonnements')).length
  const e = (await lou.appel('GET', '/compte/export')).corps
  assert.ok(e.abonnes.some((a) => a.username === 'bob'))
  await lou.appel('DELETE', '/compte')
  assert.ok((await t.base('abonnements')).length < avant)
  assert.equal((await t.base('abonnements').whereIn('suivi_id', t.base('utilisateurs').select('id').where({ username: 'vinyl_lou' }))).length, 0)
  assert.deepEqual((await bob.appel('GET', '/playlists/suivies')).corps, [])
  assert.equal((await bob.appel('GET', '/membres/vinyl_lou')).statut, 404)
})
