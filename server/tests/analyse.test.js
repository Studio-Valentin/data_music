// =============================================================
// « Analyser la playlist » : vinyles (faux Discogs), BPM et tonalité
// (faux GetSongBPM). Aucun appel aux vrais services.
// =============================================================
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { preparer } from './outils.js'
import { versCamelot } from '../src/bpm/tonalite.js'
import { memeTitre } from '../src/texte.js'

const reponse = (statut, corps) => new Response(JSON.stringify(corps), { status: statut, headers: { 'content-type': 'application/json' } })
const appelsDiscogs = []
const appelsBpm = []

const release = (id, titre, artiste, annee, pistes) => ({
  id,
  title: titre,
  year: annee,
  artists: [{ id: 1, name: artiste }],
  labels: [{ id: 2, name: 'Virgin', catno: 'X' }],
  formats: [{ name: 'Vinyl', qty: '1', descriptions: ['LP'] }],
  genres: ['Electronic'],
  styles: [],
  tracklist: pistes.map(([position, title]) => ({ type_: 'track', position, title })),
})
const RELEASES = {
  100: release(100, 'Homework', 'Daft Punk', 1997, [['A1', 'Daftendirekt'], ['B3', 'Around The World']]),
  101: release(101, 'Homework', 'Daft Punk', 2010, [['A1', 'Daftendirekt'], ['B3', 'Around The World']]), // réédition
  200: release(200, 'Mezzanine', 'Massive Attack', 1998, [['A1', 'Angel'], ['B1', 'Teardrop']]),
  300: release(300, 'Autre', 'Quelqu’un d’autre', 2000, [['A1', 'Teardrop']]),
  400: release(400, 'Compilation', 'Aphex Twin', 1999, [['A1', 'Windowlicker'], ['A2', 'Xtal']]), // album
  401: release(401, 'Windowlicker', 'Aphex Twin', 1999, [['A1', 'Windowlicker'], ['B1', 'Formula']]), // maxi
  500: release(500, 'Sour Times', 'Portishead', 1994, [['A1', 'Sour Times (Lot More)'], ['B1', 'Sour Times (Instrumental)']]), // promo : remixes seuls
  501: release(501, 'Sour Times', 'Portishead', 1995, [['A1', 'Sour Times'], ['B1', 'Sour Times (Lot More)']]),
}

async function fauxDiscogs(url) {
  appelsDiscogs.push(url.pathname + url.search)
  const p = url.searchParams
  if (url.pathname === '/database/search') {
    const artiste = (p.get('artist') ?? '').toLowerCase()
    if (artiste.includes('daft')) return reponse(200, { results: [{ id: 101, master_id: 9, year: '2010' }, { id: 100, master_id: 9, year: '1997' }] })
    if (artiste.includes('massive')) return reponse(200, { results: [{ id: 300, master_id: 0 }, { id: 200, master_id: 7, year: '1998' }] })
    // L'album arrive en premier chez Discogs, le maxi ensuite
    if (artiste.includes('aphex')) {
      return reponse(200, { results: [{ id: 400, master_id: 40, year: '1999', format: ['Vinyl', 'LP', 'Album'] }, { id: 401, master_id: 41, year: '1999', format: ['Vinyl', '12"', 'Single'] }] })
    }
    // Deux pressages du même maxi : le plus ancien n'a que des remixes
    if (artiste.includes('portishead')) {
      return reponse(200, { results: [{ id: 501, master_id: 50, year: '1995', format: ['Vinyl', '12"'] }, { id: 500, master_id: 50, year: '1994', format: ['Vinyl', '12"', 'Promo'] }] })
    }
    return reponse(200, { results: [] })
  }
  const r = RELEASES[url.pathname.split('/').pop()]
  return r ? reponse(200, r) : reponse(404, {})
}

async function fauxBpm(url, init) {
  appelsBpm.push({ chemin: url.pathname, lookup: url.searchParams.get('lookup'), cle: init.headers['x-api-key'], id: url.searchParams.get('id') })
  if (url.pathname === '/search/') {
    const lookup = url.searchParams.get('lookup')
    if (lookup.includes('Around The World')) return reponse(200, { search: [{ id: 'aw1', title: 'Around the World', tempo: '121', key_of: 'F♯m', artist: { name: 'Daft Punk' } }] })
    if (lookup.includes('Teardrop')) return reponse(200, { search: [{ id: 'td1', title: 'Teardrop', artist: { name: 'Massive Attack' } }] })
    if (lookup.includes('Angel')) return reponse(200, { search: [{ id: 'an1', title: 'Angel', tempo: '80', open_key: '6m', artist: { name: 'Massive Attack' } }] })
    return reponse(200, { search: { error: 'no result' } })
  }
  if (url.pathname === '/song/') return reponse(200, { song: { id: 'td1', title: 'Teardrop', tempo: '77', key_of: 'Am' } })
  return reponse(404, {})
}

const m = (id, titre, artiste, plus = {}) => ({ id, titre, artiste, disqueId: null, videoId: null, bpm: null, tonalite: null, ...plus })

let t, auteur, collegue, autre, playlistId
before(async () => {
  t = await preparer(
    { DISCOGS_CONSUMER_KEY: 'k', DISCOGS_CONSUMER_SECRET: 's', GETSONGBPM_API_KEY: 'cle-bpm-test' },
    { envoyerDiscogs: fauxDiscogs, envoyerBpm: fauxBpm },
  )
  auteur = t.nouveau()
  collegue = t.nouveau()
  autre = t.nouveau()
  await auteur.inscrire('auteur@exemple.fr')
  await collegue.inscrire('collegue@exemple.fr')
  await autre.inscrire('autre@exemple.fr')
  const r = await auteur.appel('POST', '/playlists', {
    nom: 'À analyser',
    origine: 'youtube',
    morceaux: [
      m('yt:aaaaaaaaaaa', 'Around The World', 'Daft Punk', { videoId: 'aaaaaaaaaaa' }),
      m('yt:bbbbbbbbbbb', 'Teardrop (Mad Professor Remix)', 'Massive Attack'),
      m('rb:1', 'Angel', 'Massive Attack', { bpm: 81, sourceBpm: 'rekordbox' }), // BPM connu : on garde le sien
      m('yt:ccccccccccc', 'Inconnu', 'Personne'),
      m('100:A1', 'Daftendirekt', 'Daft Punk', { disqueId: '100', bpm: 112, tonalite: '4A' }), // déjà complet
    ],
  })
  playlistId = r.corps.id
})
after(() => t.fermer())

async function attendreFin(nav) {
  for (let i = 0; i < 100; i++) {
    const e = (await nav.appel('GET', `/playlists/${playlistId}/analyse`)).corps
    if (e.etat !== 'en_cours') return e
    await new Promise((ok) => setTimeout(ok, 20))
  }
  throw new Error('analyse trop longue')
}

test('tonalités GetSongBPM ramenées en Camelot', () => {
  assert.deepEqual(['F♯m', 'Am', 'E♭', '6m', '8B', 'inconnue', null].map(versCamelot), ['11A', '8A', '5B', '1A', '8B', null, null])
})

test('titres : la version de l’album compte comme l’originale, pas un remix', () => {
  assert.deepEqual(
    ['Teardrop (LP Version)', 'Teardrop (Album Version)', 'Teardrop (Original Version)', 'Teardrop (Scream Team Remix)', 'Angel'].map((x) => memeTitre('Teardrop', x)),
    ['sur', 'sur', 'sur', 'averifier', null],
  )
})

test('analyse : réservée à qui peut modifier les morceaux', async () => {
  assert.equal((await t.nouveau().appel('POST', `/playlists/${playlistId}/analyse`)).statut, 401)
  assert.equal((await autre.appel('POST', `/playlists/${playlistId}/analyse`)).statut, 404)
  assert.equal((await autre.appel('POST', '/playlists/inconnue/analyse')).statut, 404)
})

test('analyse : propositions, sans toucher à ce qui est connu', async () => {
  const depart = await auteur.appel('POST', `/playlists/${playlistId}/analyse`)
  assert.equal(depart.statut, 202)
  const e = await attendreFin(auteur)
  assert.equal(e.etat, 'fini')
  assert.deepEqual([e.total, e.fait, e.complets, e.restants, e.avertissements], [4, 4, 1, 0, []])
  const par = Object.fromEntries(e.propositions.map((p) => [p.morceauId, p]))

  // Daft Punk : sûr, et le pressage le plus ancien (1997, pas la réédition)
  assert.equal(par['yt:aaaaaaaaaaa'].vinyle.niveau, 'sur')
  assert.equal(par['yt:aaaaaaaaaaa'].vinyle.disqueId, '100')
  assert.equal(par['yt:aaaaaaaaaaa'].vinyle.position, 'B3')
  assert.deepEqual(par['yt:aaaaaaaaaaa'].bpm, { bpm: 121, tonalite: '11A' })
  // Remix : à vérifier ; le disque d'un autre artiste est écarté ; tempo lu sur la fiche
  assert.equal(par['yt:bbbbbbbbbbb'].vinyle.niveau, 'averifier')
  assert.equal(par['yt:bbbbbbbbbbb'].vinyle.disqueId, '200')
  // Angel : vinyle trouvé ; BPM rekordbox gardé, seule la tonalité manquait
  assert.deepEqual(par['rb:1'].bpm, { bpm: null, tonalite: '1A' })
  assert.equal(par['yt:ccccccccccc'], undefined) // rien trouvé
  assert.equal(par['100:A1'], undefined) // déjà complet : pas analysé
  // La clé GetSongBPM part dans un en-tête, jamais dans l'adresse
  assert.ok(appelsBpm.every((a) => a.cle === 'cle-bpm-test'))
  assert.ok(appelsBpm.some((a) => a.chemin === '/song/' && a.id === 'td1'))

  // Une seule analyse à la fois ; un autre membre ne voit pas la mienne
  assert.deepEqual((await autre.appel('GET', `/playlists/${playlistId}/analyse`)).corps, { etat: 'aucun' })
})

test('appliquer : seulement les choix cochés, à la même place', async () => {
  const choix = [
    { morceauId: 'yt:aaaaaaaaaaa', vinyle: true, bpm: true },
    { morceauId: 'yt:bbbbbbbbbbb', vinyle: false, bpm: true }, // remix : vinyle refusé
    { morceauId: 'rb:1', vinyle: true, bpm: true },
    { morceauId: 'inconnu', vinyle: true, bpm: true }, // ignoré
  ]
  assert.equal((await autre.appel('POST', `/playlists/${playlistId}/analyse/appliquer`, { choix })).statut, 400) // pas son analyse
  const r = await auteur.appel('POST', `/playlists/${playlistId}/analyse/appliquer`, { choix })
  assert.equal(r.statut, 200)
  assert.deepEqual(r.corps.bilan, { vinyles: 2, bpm: 3, doublons: 0 })
  const morceaux = r.corps.playlist.morceaux
  assert.deepEqual(morceaux.map((x) => x.id), ['100:B3', 'yt:bbbbbbbbbbb', '200:A1', 'yt:ccccccccccc', '100:A1'])
  const [aw, td, an] = morceaux
  assert.deepEqual([aw.titre, aw.artiste, aw.disqueId, aw.disqueTitre, aw.position, aw.annee, aw.videoId], ['Around The World', 'Daft Punk', '100', 'Homework', 'B3', 1997, 'aaaaaaaaaaa'])
  assert.deepEqual([aw.bpm, aw.tonalite, aw.sourceBpm, aw.label, aw.genre], [121, '11A', 'getsongbpm', 'Virgin', 'Electronic'])
  assert.deepEqual([td.titre, td.disqueId, td.bpm, td.tonalite], ['Teardrop (Mad Professor Remix)', null, 77, '8A'])
  assert.deepEqual([an.bpm, an.tonalite, an.sourceBpm], [81, '1A', 'rekordbox'])
  // Une analyse ne s'applique qu'une fois
  assert.equal((await auteur.appel('POST', `/playlists/${playlistId}/analyse/appliquer`, { choix })).corps.erreur, 'analyse.erreurs.expiree')
  // La playlist reste copiable telle quelle (source 'getsongbpm' acceptée)
  assert.equal((await auteur.appel('POST', '/playlists', { nom: 'Copie', morceaux })).statut, 201)
})

test('appliquer : un vinyle déjà présent n’est pas ajouté deux fois', async () => {
  await auteur.appel('POST', `/playlists/${playlistId}/morceaux`, { morceaux: [m('yt:ddddddddddd', 'Around the World', 'Daft Punk')] })
  const avant = appelsDiscogs.length
  await auteur.appel('POST', `/playlists/${playlistId}/analyse`)
  const e = await attendreFin(auteur)
  assert.equal(e.propositions.find((p) => p.morceauId === 'yt:ddddddddddd').vinyle.disqueId, '100')
  assert.equal(appelsDiscogs.length, avant) // même morceau (à la casse près) : déjà cherché, rien redemandé
  const r = await auteur.appel('POST', `/playlists/${playlistId}/analyse/appliquer`, { choix: [{ morceauId: 'yt:ddddddddddd', vinyle: true, bpm: true }] })
  assert.deepEqual(r.corps.bilan, { vinyles: 0, bpm: 1, doublons: 1 })
  assert.equal(r.corps.playlist.morceaux.at(-1).id, 'yt:ddddddddddd')
})

test('vinyle : le maxi plutôt que l’album, et un autre pressage si le premier n’a que des remixes', async () => {
  const p = await auteur.appel('POST', '/playlists', {
    nom: 'Maxis',
    morceaux: [m('yt:eeeeeeeeeee', 'Windowlicker', 'Aphex Twin'), m('yt:fffffffffff', 'Sour Times', 'Portishead')],
  })
  playlistId = p.corps.id
  const avant = appelsDiscogs.length
  await auteur.appel('POST', `/playlists/${playlistId}/analyse`)
  const e = await attendreFin(auteur)
  const par = Object.fromEntries(e.propositions.map((x) => [x.morceauId, x.vinyle]))
  assert.deepEqual([par['yt:eeeeeeeeeee'].disqueId, par['yt:eeeeeeeeeee'].niveau], ['401', 'sur'])
  assert.deepEqual([par['yt:fffffffffff'].disqueId, par['yt:fffffffffff'].position, par['yt:fffffffffff'].niveau], ['501', 'A1', 'sur'])
  const fiches = appelsDiscogs.slice(avant).filter((a) => a.startsWith('/releases/'))
  assert.ok(!fiches.includes('/releases/400')) // maxi trouvé d'abord : l'album n'est même pas ouvert
  assert.ok(fiches.indexOf('/releases/500') < fiches.indexOf('/releases/501')) // le plus ancien essayé d'abord
})

test('sans Discogs ni GetSongBPM : indisponible', async () => {
  await t.fermer()
  const sans = await preparer()
  const n = sans.nouveau()
  await n.inscrire('sans@exemple.fr')
  const p = await n.appel('POST', '/playlists', { nom: 'P', morceaux: [m('x', 'Titre', 'Artiste')] })
  assert.equal((await n.appel('POST', `/playlists/${p.corps.id}/analyse`)).corps.erreur, 'analyse.erreurs.indisponible')
  await sans.fermer()
  t = { fermer: async () => {} }
})
