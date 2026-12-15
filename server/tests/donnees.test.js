import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { morceau, preparer } from './outils.js'

let t, n
before(async () => {
  t = await preparer()
  n = t.nouveau()
  await n.inscrire('donnees@exemple.fr')
})
after(() => t.fermer())

test('listes : sans doublon, note, achat', async () => {
  await n.appel('PUT', '/listes/wantlist/disque-1')
  let l = (await n.appel('PUT', '/listes/wantlist/disque-1')).corps
  assert.equal(l.wantlist.length, 1)
  l = (await n.appel('POST', '/listes/achats', { disqueId: 'disque-1' })).corps
  assert.deepEqual([l.wantlist.length, l.collection.length], [0, 1])
  l = (await n.appel('PATCH', '/listes/collection/disque-1', { note: 4 })).corps
  assert.equal(l.collection[0].note, 4)
  l = (await n.appel('PUT', '/listes/collection/disque-1')).corps
  assert.equal(l.collection[0].note, 4) // ajouter de nouveau n'efface pas la note
  l = (await n.appel('PATCH', '/listes/collection/disque-1', { note: 0 })).corps
  assert.equal('note' in l.collection[0], false)
  for (const note of [6, -1, 2.5, '3']) assert.equal((await n.appel('PATCH', '/listes/collection/disque-1', { note })).statut, 400)
  for (const u of ['/listes/autre/x', '/listes/wantlist/' + encodeURIComponent('a b'), '/listes/wantlist/' + 'x'.repeat(65)]) assert.equal((await n.appel('PUT', u)).statut, 400)
  l = (await n.appel('DELETE', '/listes/collection/disque-1')).corps
  assert.equal(l.collection.length, 0)
  // Ajouter à la collection un disque de la wantlist l'en retire
  await n.appel('PUT', '/listes/wantlist/disque-2')
  l = (await n.appel('PUT', '/listes/collection/disque-2')).corps
  assert.deepEqual([l.wantlist.some((d) => d.id === 'disque-2'), l.collection.some((d) => d.id === 'disque-2')], [false, true])
  await n.appel('DELETE', '/listes/collection/disque-2')
})

test('playlists : créer, renommer, doublons, réordonner, retirer, supprimer', async () => {
  const p = (await n.appel('POST', '/playlists', { nom: '  Ma   liste 🎵 é ', morceaux: [1, 2, 3, 4].map(morceau) })).corps
  assert.equal(p.nom, 'Ma liste 🎵 é')
  const u = '/playlists/' + p.id
  const ordre = (x) => x.morceaux.map((m) => m.titre.slice(-1)).join('')
  assert.equal(ordre(p), '1234')
  const { ajouteLe, ajoutePar, ...premier } = p.morceaux[0]
  assert.ok(!Number.isNaN(Date.parse(ajouteLe)))
  assert.equal(ajoutePar, null) // ce membre n'a pas encore de username
  assert.deepEqual(premier, morceau(1)) // rien n'est perdu ni transformé
  assert.equal(ordre((await n.appel('PUT', u + '/ordre', { de: 0, vers: 2 })).corps), '2314')
  assert.equal(ordre((await n.appel('PUT', u + '/ordre', { de: 3, vers: 0 })).corps), '4231')
  assert.equal(ordre((await n.appel('PUT', u + '/ordre', { de: 0, vers: 99 })).corps), '4231')
  const r = (await n.appel('POST', u + '/morceaux', { morceaux: [morceau(1), morceau(5), morceau(5)] })).corps
  assert.deepEqual([r.ajoutes, r.doublons, ordre(r.playlist)], [1, 2, '42315'])
  assert.equal(ordre((await n.appel('DELETE', u + '/morceaux?morceau=' + encodeURIComponent('disque-3:A3'))).corps), '4215')
  assert.equal(ordre((await n.appel('PUT', u + '/ordre', { de: 3, vers: 1 })).corps), '4521')
  assert.equal((await n.appel('PATCH', u, { nom: 'Autre' })).corps.nom, 'Autre')
  assert.equal((await n.appel('PATCH', u, { nom: '  ' })).corps.erreur, 'playlists.erreurs.nomVide')
  assert.equal((await n.appel('PATCH', u, { nom: 'x'.repeat(61) })).corps.erreur, 'playlists.erreurs.nomLong')
  assert.equal((await n.appel('PATCH', u, {})).statut, 400)
  assert.equal((await n.appel('DELETE', u)).statut, 204)
  assert.equal((await n.appel('GET', u)).statut, 404)
})

test('smart playlist : on enregistre le choix, jamais l’ordre', async () => {
  const p = (await n.appel('POST', '/playlists', { nom: 'Smart', morceaux: [1, 2, 3].map(morceau) })).corps
  const u = '/playlists/' + p.id
  const ordre = (x) => x.morceaux.map((m) => m.titre.slice(-1)).join('')
  assert.equal(p.smart, false) // désactivée par défaut
  const active = (await n.appel('PATCH', u, { smart: true })).corps
  assert.deepEqual([active.smart, ordre(active)], [true, '123']) // l'ordre d'origine est intact
  assert.equal((await n.appel('GET', '/playlists')).corps.find((x) => x.id === p.id).smart, true)
  assert.equal((await n.appel('PATCH', u, { smart: 'oui' })).statut, 400)
  const desactivee = (await n.appel('PATCH', u, { smart: false })).corps
  assert.deepEqual([desactivee.smart, ordre(desactivee)], [false, '123'])
})

test('playlists : modifications simultanées sans perte', async () => {
  const p = (await n.appel('POST', '/playlists', { nom: 'Course' })).corps
  const u = `/playlists/${p.id}/morceaux`
  const rs = await Promise.all([1, 2, 3, 4, 5, 6, 7, 8].map((i) => n.appel('POST', u, { morceaux: [morceau(i)] })))
  assert.ok(rs.every((r) => r.statut === 200))
  const fin = (await n.appel('GET', '/playlists/' + p.id)).corps
  assert.equal(fin.morceaux.length, 8)
  const rangs = (await t.base('playlist_morceaux').where({ playlist_id: p.id })).map((m) => m.rang)
  assert.equal(new Set(rangs).size, 8)
})

test('playlists : morceaux vérifiés', async () => {
  for (const m of [null, 'x', {}, { ...morceau(1), id: '' }, { ...morceau(1), titre: 'x'.repeat(301) }, { ...morceau(1), videoId: '<script>' }, { ...morceau(1), disqueId: '../x' }]) {
    assert.equal((await n.appel('POST', '/playlists', { nom: 'X', morceaux: [m] })).statut, 400)
  }
})

test('import rekordbox : BPM, tonalité, genre et label conservés', async () => {
  const m = { ...morceau(1), id: 'rb:abc', disqueId: null, disqueTitre: null, position: null, bpm: 124.98, tonalite: '8A', sourceBpm: 'rekordbox', genre: 'House', label: 'Roulé' }
  const p = (await n.appel('POST', '/playlists', { nom: 'Set', origine: 'rekordbox', morceaux: [{ ...m, chemin: 'file://localhost/Users/moi/x.mp3' }] })).corps
  assert.equal(p.origine, 'rekordbox')
  const { ajouteLe, ajoutePar, ...relu } = p.morceaux[0]
  assert.ok(ajouteLe && ajoutePar === null)
  assert.deepEqual(relu, m) // et le chemin du fichier n'est pas gardé
  for (const faux of [{ bpm: 5 }, { bpm: 1000 }, { bpm: '124' }, { tonalite: '13A' }, { tonalite: 'Am' }, { sourceBpm: 'x' }, { genre: 'x'.repeat(101) }]) {
    assert.equal((await n.appel('POST', '/playlists', { nom: 'X', morceaux: [{ ...m, ...faux }] })).statut, 400, JSON.stringify(faux))
  }
  assert.equal((await n.appel('POST', '/playlists', { nom: 'X', origine: 'pirate' })).statut, 400)

  const u = `/playlists/${p.id}/morceaux?morceau=rb:abc`
  const corrige = (await n.appel('PATCH', u, { bpm: 125, tonalite: '9B' })).corps.morceaux[0]
  assert.deepEqual([corrige.bpm, corrige.tonalite, corrige.sourceBpm], [125, '9B', 'utilisateur'])
  const vide = (await n.appel('PATCH', u, {})).corps.morceaux[0]
  assert.deepEqual([vide.bpm, vide.tonalite, vide.sourceBpm], [null, null, null])
  assert.equal((await n.appel('PATCH', u, { bpm: 'abc' })).corps.erreur, 'playlist.bpm.erreurs.bpm')
  assert.equal((await n.appel('PATCH', u + 'inconnu', { bpm: 120 })).statut, 404)
})

test('import : 2 000 morceaux acceptés, pas un de plus', async () => {
  const long = (i) => ({ ...morceau(i), titre: 'T'.repeat(250) + i, artiste: 'A'.repeat(200), label: 'L'.repeat(150) })
  const liste = Array.from({ length: 2000 }, (_, i) => long(i))
  const r = await n.appel('POST', '/playlists', { nom: 'Grosse', morceaux: liste })
  assert.equal(r.statut, 201)
  assert.equal(r.corps.morceaux.length, 2000)
  assert.equal((await n.appel('POST', '/playlists', { nom: 'Trop', morceaux: [...liste, long(2000)] })).statut, 400)
})

test('vidéos : proposer, remplacer, oublier', async () => {
  const u = '/videos?morceau=' + encodeURIComponent('disque-1:A1')
  assert.equal((await n.appel('GET', u)).corps.videoId, null)
  await n.appel('PUT', u, { videoId: 'FGBhQbmPwH8' })
  await n.appel('PUT', u, { videoId: 'aaaaaaaaaaa' })
  assert.equal((await n.appel('GET', u)).corps.videoId, 'aaaaaaaaaaa')
  assert.equal((await n.appel('PUT', u, { videoId: 'trop-court' })).statut, 400)
  assert.equal((await n.appel('DELETE', u)).statut, 204)
  assert.equal((await n.appel('GET', u)).corps.videoId, null)
})

test('playlists : description (200 caractères au plus, facultative)', async () => {
  const p = (await n.appel('POST', '/playlists', { nom: 'Décrite', description: '  Warm-up   deep house ' })).corps
  assert.equal(p.description, 'Warm-up deep house')
  const u = '/playlists/' + p.id
  assert.equal((await n.appel('PATCH', u, { description: '🎵'.repeat(200) })).corps.description.length, 400) // 200 emojis = 200 caractères
  const trop = await n.appel('PATCH', u, { description: 'x'.repeat(201) })
  assert.deepEqual([trop.statut, trop.corps.erreur], [400, 'playlists.erreurs.descriptionLongue'])
  assert.equal((await n.appel('PATCH', u, { description: 42 })).statut, 400)
  assert.equal((await n.appel('PATCH', u, { description: '   ' })).corps.description, null)
  assert.equal((await n.appel('POST', '/playlists', { nom: 'Sans' })).corps.description, null)
})
