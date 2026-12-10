import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { morceau, preparer } from './outils.js'
import { peutModifierPlaylist, peutVoirPlaylist, peutVoirProfil } from '../src/regles/visibilite.js'

let t, alice, bob, visiteur
before(async () => {
  t = await preparer()
  alice = t.nouveau()
  bob = t.nouveau()
  visiteur = t.nouveau()
  await alice.inscrire('alice@exemple.fr')
  await bob.inscrire('bob@exemple.fr')
  await alice.appel('PUT', '/profil/username', { username: 'alice' })
})
after(() => t.fermer())

test('règles : tous les cas', () => {
  for (const profil of [0, 1])
    for (const publique of [0, 1])
      for (const lecteur of ['moi', 'autre', null]) {
        const attendu = lecteur === 'moi' || (profil === 1 && publique === 1)
        assert.equal(peutVoirPlaylist({ proprietaire_id: 'moi', est_publique: publique }, { est_public: profil }, lecteur), attendu)
        assert.equal(peutModifierPlaylist({ proprietaire_id: 'moi' }, lecteur), lecteur === 'moi')
        assert.equal(peutVoirProfil({ id: 'moi', est_public: profil }, lecteur), lecteur === 'moi' || profil === 1)
      }
  assert.equal(peutVoirPlaylist({ proprietaire_id: 'moi', est_publique: 1 }, undefined, null), false)
  assert.equal(peutModifierPlaylist({ proprietaire_id: null }, null), false)
})

test('playlist : visible seulement si elle ET le profil sont publics', async () => {
  const p = (await alice.appel('POST', '/playlists', { nom: 'Secrète', morceaux: [morceau(1)] })).corps
  assert.equal(p.estPublique, false)
  for (const [profil, playlist, attendu] of [[false, false, 404], [true, false, 404], [false, true, 404], [true, true, 200]]) {
    await alice.appel('PATCH', '/profil', { estPublic: profil })
    await alice.appel('PATCH', '/playlists/' + p.id, { estPublique: playlist })
    for (const n of [bob, visiteur]) assert.equal((await n.appel('GET', '/playlists/' + p.id)).statut, attendu)
    assert.equal((await alice.appel('GET', '/playlists/' + p.id)).statut, 200)
  }
  const vue = (await visiteur.appel('GET', '/playlists/' + p.id)).corps
  assert.deepEqual(vue.auteur, { username: 'alice', photo: null })
  assert.ok(!JSON.stringify(vue).includes('alice@exemple.fr'))
  // Privée et inexistante : exactement la même réponse
  await alice.appel('PATCH', '/playlists/' + p.id, { estPublique: false })
  const privee = await bob.appel('GET', '/playlists/' + p.id)
  const absente = await bob.appel('GET', '/playlists/00000000-0000-4000-8000-000000000000')
  assert.deepEqual([privee.statut, privee.corps], [absente.statut, absente.corps])
})

test('un autre membre ne peut rien modifier, même une playlist publique', async () => {
  await alice.appel('PATCH', '/profil', { estPublic: true })
  const p = (await alice.appel('POST', '/playlists', { nom: 'Publique', morceaux: [morceau(1), morceau(2)] })).corps
  await alice.appel('PATCH', '/playlists/' + p.id, { estPublique: true })
  const avant = (await alice.appel('GET', '/playlists/' + p.id)).corps
  for (const [methode, chemin, corps] of [
    ['PATCH', '', { nom: 'Piratée' }],
    ['PATCH', '', { description: 'Piratée' }],
    ['PATCH', '', { estPublique: false }],
    ['PATCH', '', { smart: true }],
    ['POST', '/morceaux', { morceaux: [morceau(9)] }],
    ['DELETE', '/morceaux?morceau=' + encodeURIComponent('disque-1:A1')],
    ['PUT', '/ordre', { de: 0, vers: 1 }],
    ['PATCH', '/morceaux?morceau=' + encodeURIComponent('disque-1:A1'), { bpm: 120 }],
    ['DELETE', ''],
  ]) {
    assert.equal((await bob.appel(methode, `/playlists/${p.id}${chemin}`, corps)).statut, 404, methode + chemin)
    assert.equal((await visiteur.appel(methode, `/playlists/${p.id}${chemin}`, corps)).statut, 401, methode + chemin)
  }
  assert.deepEqual((await alice.appel('GET', '/playlists/' + p.id)).corps, avant)
})

test('visiteur : tout le reste est fermé', async () => {
  for (const [m, u] of [['GET', '/listes'], ['GET', '/playlists'], ['GET', '/compte/export'], ['GET', '/usernames/abc'], ['GET', '/videos?morceau=x'], ['PUT', '/listes/wantlist/x'], ['POST', '/playlists'], ['DELETE', '/compte'], ['PATCH', '/profil'], ['PUT', '/videos?morceau=x']]) {
    assert.equal((await visiteur.appel(m, u)).statut, 401, `${m} ${u}`)
  }
})

test('listes et vidéos : chacun les siennes', async () => {
  await alice.appel('PUT', '/listes/collection/disque-1')
  await alice.appel('PUT', '/videos?morceau=m1', { videoId: 'FGBhQbmPwH8' })
  assert.deepEqual((await bob.appel('GET', '/listes')).corps, { collection: [], wantlist: [] })
  assert.equal((await bob.appel('GET', '/videos?morceau=m1')).corps.videoId, null)
  await bob.appel('DELETE', '/videos?morceau=m1')
  await bob.appel('DELETE', '/listes/collection/disque-1')
  assert.equal((await alice.appel('GET', '/videos?morceau=m1')).corps.videoId, 'FGBhQbmPwH8')
  assert.equal((await alice.appel('GET', '/listes')).corps.collection.length, 1)
})
