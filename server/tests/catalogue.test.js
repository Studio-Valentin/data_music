// =============================================================
// Catalogue Discogs et import d'une collection.
// Aucun appel au vrai Discogs : un faux Discogs répond avec des fiches
// d'exemple, dans le format de l'API Discogs.
// =============================================================
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { ENV, preparer } from './outils.js'
import { creerClientDiscogs } from '../src/discogs/client.js'

// ---------- Le faux Discogs ----------
const RELEASE = {
  id: 249504,
  title: 'Homework',
  artists: [{ id: 1289, name: 'Daft Punk' }, { id: 77, name: 'Invité (2)' }],
  labels: [{ id: 750, name: 'Virgin', catno: 'V 2821' }],
  formats: [{ name: 'Vinyl', qty: '2', descriptions: ['LP', 'Album'] }],
  country: 'France',
  year: 1997,
  genres: ['Electronic'],
  styles: ['House', 'Techno'],
  tracklist: [
    { type_: 'heading', position: '', title: 'Face A' },
    { type_: 'track', position: 'A1', title: 'Daftendirekt', duration: '2:44' },
    { type_: 'index', position: '', title: 'Medley', sub_tracks: [{ type_: 'track', position: 'A2a', title: 'Partie 1' }, { type_: 'track', position: 'A2b', title: 'Partie 2' }] },
    { type_: 'track', position: 'B1', title: 'Around The World', duration: 'n/a' },
  ],
  videos: [
    { uri: 'https://www.youtube.com/watch?v=LKYPYj2XX80', title: 'Daft Punk - Around The World' },
    { uri: 'https://vimeo.com/123', title: 'Pas YouTube' },
  ],
  images: [
    { type: 'secondary', uri: 'https://i.discogs.com/dos.jpg', uri150: 'https://i.discogs.com/dos-150.jpg' },
    { type: 'primary', uri: 'https://i.discogs.com/face.jpg', uri150: 'https://i.discogs.com/face-150.jpg' },
  ],
}
const basique = (id, titre) => ({
  id,
  title: titre,
  year: 0,
  artists: [{ id: 1, name: 'Artiste' }],
  labels: [{ id: 2, name: 'Label', catno: 'X1' }],
  formats: [{ name: 'Vinyl', qty: '1', descriptions: ['12"'] }],
  genres: ['Electronic'],
  styles: [],
  thumb: `https://i.discogs.com/${id}-150.jpg`,
  cover_image: `https://i.discogs.com/${id}.jpg`,
})

const appels = []
let enPanne = false
const reponse = (statut, corps, entetes = {}) => new Response(corps === undefined ? '' : JSON.stringify(corps), { status: statut, headers: { 'content-type': 'application/json', ...entetes } })

async function fauxDiscogs(url, init) {
  appels.push({ chemin: url.pathname + url.search, entetes: init.headers })
  if (enPanne) throw new Error('réseau')
  const p = url.pathname
  const page = Number(url.searchParams.get('page') || 1)
  if (p === '/database/search' && url.searchParams.get('type') === 'release')
    return reponse(200, { results: [{ id: 249504, type: 'release', title: 'Daft Punk - Homework', year: '1997', format: ['Vinyl', 'LP', 'Album'], label: ['Virgin', 'Autre'], catno: 'V 2821', genre: ['Electronic'], style: ['House'], country: 'France', thumb: 't.jpg', cover_image: 'c.jpg' }] })
  if (p === '/database/search')
    return reponse(200, {
      results: [
        { id: 1289, type: 'artist', title: 'Daft Punk', thumb: 'https://i.discogs.com/artiste.jpg' },
        { id: 9, type: 'master', title: 'Daft Punk - Homework' },
        { id: 249504, type: 'release', title: 'Daft Punk - Homework', year: '1997', thumb: '', cover_image: 'https://i.discogs.com/pochette.jpg' },
        { id: 750, type: 'label', title: 'Virgin (2)', thumb: 'https://st.discogs.com/images/spacer.gif' },
      ],
    })
  if (p === '/releases/249504') return reponse(200, RELEASE)
  if (/^\/releases\/\d+$/.test(p)) return reponse(404, { message: 'Release not found.' })
  if (p === '/artists/1289') return reponse(200, { id: 1289, name: 'Daft Punk', profile: 'Duo [b]français[/b], voir [a=Thomas Bangalter] et [l123].', images: [{ type: 'primary', uri150: 'a.jpg' }] })
  if (p === '/artists/1289/releases')
    return reponse(200, {
      releases: [
        { id: 9, type: 'master', main_release: 249504, title: 'Homework', artist: 'Daft Punk', role: 'Main', year: 1997 },
        { id: 249504, type: 'release', title: 'Homework', artist: 'Daft Punk', role: 'Main', year: 1997, format: 'LP, Album' },
        { id: 5, type: 'release', title: 'Remix pour un autre', artist: 'Autre', role: 'Remix', year: 2000 },
      ],
    })
  if (p === '/users/dj_test/collection/folders/0/releases')
    return reponse(200, { pagination: { page, pages: 2 }, releases: page === 1 ? [{ rating: 4, basic_information: basique(101, 'Un') }, { rating: 0, basic_information: basique(102, 'Deux') }] : [{ rating: 5, basic_information: basique(103, 'Trois') }] })
  if (p === '/users/dj_test/wants') return reponse(200, { pagination: { page: 1, pages: 1 }, wants: [{ rating: 0, basic_information: basique(201, 'Envie') }] })
  if (p === '/users/prive/wants') return reponse(403, { message: 'You are not allowed to view this resource.' })
  return reponse(404, { message: 'Not found' })
}

// ---------- Préparation ----------
let t, sansCle, n
before(async () => {
  sansCle = await preparer()
  t = await preparer({ DISCOGS_CONSUMER_KEY: 'cle-test', DISCOGS_CONSUMER_SECRET: 'secret-test' }, { envoyerDiscogs: fauxDiscogs })
  n = t.nouveau()
  await n.inscrire('discogs@exemple.fr')
})
after(async () => {
  await sansCle.fermer()
  await t.fermer()
})

const attendreImport = async (nav) => {
  for (let i = 0; i < 50; i++) {
    const r = (await nav.appel('GET', '/discogs/import')).corps
    if (r.etat !== 'en_cours') return r
    await new Promise((ok) => setTimeout(ok, 20))
  }
  throw new Error('import trop long')
}

test('sans clé Discogs : catalogue indisponible', async () => {
  const v = sansCle.nouveau()
  assert.deepEqual((await v.appel('GET', '/catalogue/etat')).corps, { discogs: false, bpm: false })
  assert.equal((await v.appel('GET', '/catalogue/recherche?q=daft')).statut, 503)
  await assert.rejects(preparer({ DISCOGS_CONSUMER_KEY: 'seule' }), /vont ensemble/)
  // Réglages : interrupteur, jeton personnel, nom d'application
  const { lireConfig } = await import('../src/config.js')
  const config = (plus) => lireConfig({ ...ENV, ...plus }).discogs
  assert.equal(config({ DISCOGS_CONSUMER_KEY: 'k', DISCOGS_CONSUMER_SECRET: 's', DISCOGS_ENABLED: 'false' }).actif, false)
  assert.equal(config({ DISCOGS_CONSUMER_KEY: 'k', DISCOGS_CONSUMER_SECRET: 's', DISCOGS_ENABLED: 'true' }).actif, true)
  assert.equal(config({ DISCOGS_TOKEN: 'j' }).actif, true)
  assert.equal(config({ DISCOGS_USER_AGENT: 'Autre/2.0' }).agent, 'Autre/2.0')
})

test('recherche : vinyles convertis, puis servis depuis la copie', async () => {
  const v = t.nouveau() // un visiteur peut chercher
  assert.deepEqual((await v.appel('GET', '/catalogue/etat')).corps, { discogs: true, bpm: false })
  const avant = appels.length
  const r = await v.appel('GET', '/catalogue/recherche?q=daft%20punk')
  assert.equal(r.statut, 200)
  assert.deepEqual(r.corps[0], {
    id: '249504',
    title: 'Homework',
    artists: [{ id: null, name: 'Daft Punk' }],
    labels: [{ id: null, name: 'Virgin', catno: 'V 2821' }],
    format: 'LP',
    country: 'France',
    year: 1997,
    genres: ['Electronic'],
    styles: ['House'],
    image: 'c.jpg',
    thumb: 't.jpg',
    discogs: 'https://www.discogs.com/release/249504',
  })
  const appel = appels.at(-1)
  assert.match(appel.chemin, /type=release/)
  assert.match(appel.chemin, /format=Vinyl/)
  assert.equal(appel.entetes.authorization, 'Discogs key=cle-test, secret=secret-test')
  assert.match(appel.entetes['user-agent'], /^Moodio\//)
  await v.appel('GET', '/catalogue/recherche?q=daft%20punk')
  assert.equal(appels.length, avant + 1) // la 2e fois : pas de nouvel appel à Discogs
  assert.deepEqual((await v.appel('GET', '/catalogue/recherche?q=d')).corps, []) // trop court
  assert.equal((await v.appel('GET', '/catalogue/recherche?q=' + 'x'.repeat(101))).statut, 400)
})

test('suggestions : artistes, labels et disques (pas les « masters »)', async () => {
  const r = (await t.nouveau().appel('GET', '/catalogue/suggestions?q=daft')).corps
  assert.deepEqual(r, [
    { type: 'artiste', id: '1289', libelle: 'Daft Punk', image: 'https://i.discogs.com/artiste.jpg' },
    { type: 'disque', id: '249504', libelle: 'Homework', artiste: 'Daft Punk', annee: 1997, image: 'https://i.discogs.com/pochette.jpg' },
    { type: 'label', id: '750', libelle: 'Virgin', image: null }, // image vide de Discogs ignorée
  ])
})

test('fiche disque : pistes, vidéos YouTube, image principale, noms nettoyés', async () => {
  const v = t.nouveau()
  const d = (await v.appel('GET', '/catalogue/disques/249504')).corps
  assert.deepEqual(d.tracklist, [
    { position: 'A1', title: 'Daftendirekt', duration: '2:44' }, // durée gardée
    { position: 'A2a', title: 'Partie 1' },
    { position: 'A2b', title: 'Partie 2' },
    { position: 'B1', title: 'Around The World' }, // durée illisible : ignorée
  ])
  assert.deepEqual(d.videos, [{ uri: 'https://www.youtube.com/watch?v=LKYPYj2XX80', title: 'Daft Punk - Around The World' }])
  assert.deepEqual([d.image, d.thumb, d.format, d.artists[1].name], ['https://i.discogs.com/face.jpg', 'https://i.discogs.com/face-150.jpg', '2xLP', 'Invité'])
  assert.equal((await v.appel('GET', '/catalogue/disques/999')).statut, 404)
  assert.equal((await v.appel('GET', '/catalogue/disques/daft-punk-homework')).statut, 404) // les ids de la démo ne passent pas par Discogs
  // Le résumé est gardé : une collection l'affiche sans redemander à Discogs
  const avant = appels.length
  const resumes = (await v.appel('GET', '/catalogue/resumes?ids=249504')).corps
  assert.equal(appels.length, avant)
  assert.equal(resumes[0].title, 'Homework')
  assert.equal(resumes[0].tracklist, undefined)
  assert.equal((await v.appel('GET', '/catalogue/resumes?ids=1,abc')).statut, 400)
})

test('Discogs en panne : on sert la copie, même ancienne', async () => {
  await t.base('catalogue_cache').where({ cle: 'disque:249504' }).update({ maj_le: new Date('2020-01-01') })
  enPanne = true
  try {
    const r = await t.nouveau().appel('GET', '/catalogue/disques/249504')
    assert.equal(r.corps.title, 'Homework')
    assert.equal((await t.nouveau().appel('GET', '/catalogue/disques/12345')).statut, 503) // jamais lu : rien à servir
  } finally {
    enPanne = false
  }
})

test('fiche artiste et discographie : rôle principal, édition principale des masters', async () => {
  const v = t.nouveau()
  const a = (await v.appel('GET', '/catalogue/artistes/1289')).corps
  assert.equal(a.profile, 'Duo français, voir Thomas Bangalter et .')
  assert.equal(a.discogs, 'https://www.discogs.com/artist/1289')
  const disques = (await v.appel('GET', '/catalogue/artistes/1289/disques')).corps
  assert.deepEqual(disques.map((d) => d.id), ['249504']) // master + édition = un seul disque ; remix écarté
  assert.deepEqual(disques[0].artists, [{ id: '1289', name: 'Daft Punk' }])
  assert.equal((await v.appel('GET', '/catalogue/labels/4242')).statut, 404)
})

test('import Discogs : collection (2 pages) et wantlist, notes, sans doublon', async () => {
  const v = t.nouveau()
  assert.equal((await v.appel('POST', '/discogs/import', { utilisateur: 'dj_test', listes: ['collection'] })).statut, 401)
  assert.equal((await n.appel('POST', '/discogs/import', { utilisateur: 'pas valide !', listes: ['collection'] })).corps.erreur, 'discogs.erreurs.pseudo')
  assert.equal((await n.appel('POST', '/discogs/import', { utilisateur: 'dj_test', listes: ['ventes'] })).statut, 400)

  await n.appel('PUT', '/listes/collection/102') // déjà là, avant l'import
  await n.appel('PATCH', '/listes/collection/102', { note: 2 })
  assert.equal((await n.appel('POST', '/discogs/import', { utilisateur: 'dj_test', listes: ['collection', 'wantlist'] })).statut, 202)
  const fini = await attendreImport(n)
  assert.equal(fini.etat, 'fini')
  assert.deepEqual(fini.bilan, { collection: { trouves: 3, ajoutes: 2 }, wantlist: { trouves: 1, ajoutes: 1 } })
  const notes = Object.fromEntries(fini.listes.collection.map((e) => [e.id, e.note ?? 0]))
  assert.deepEqual(notes, { 101: 4, 102: 2, 103: 5 }) // la note donnée dans Moodio est gardée
  assert.deepEqual(fini.listes.wantlist.map((e) => e.id), ['201'])
  // Les disques importés s'affichent sans appel à Discogs
  const avant = appels.length
  assert.equal((await n.appel('GET', '/catalogue/resumes?ids=101,102,103,201')).corps.length, 4)
  assert.equal(appels.length, avant)
  // Deuxième import : rien de nouveau
  await n.appel('POST', '/discogs/import', { utilisateur: 'dj_test', listes: ['collection'] })
  assert.deepEqual((await attendreImport(n)).bilan, { collection: { trouves: 3, ajoutes: 0 } })
})

test('import Discogs : compte inconnu, wantlist privée', async () => {
  await n.appel('POST', '/discogs/import', { utilisateur: 'inconnu', listes: ['collection'] })
  assert.deepEqual([(await attendreImport(n)).erreur], ['discogs.erreurs.utilisateur'])
  await n.appel('POST', '/discogs/import', { utilisateur: 'prive', listes: ['wantlist'] })
  assert.deepEqual([(await attendreImport(n)).erreur], ['discogs.erreurs.prive'])
})

test('client : 60 demandes par minute au plus, un nouvel essai après un 429', async () => {
  let horloge = 0
  const attentes = []
  const reglages = { actif: true, cle: 'k', secret: 's', adresse: 'https://api.discogs.test', agent: 'Moodio/test', parMinute: 3 }
  const statuts = []
  const client = creerClientDiscogs(reglages, {
    maintenant: () => horloge,
    patienter: async (ms) => {
      attentes.push(ms)
      horloge += ms
    },
    envoyer: async () => reponse(statuts.shift() ?? 200, { ok: true }),
  })
  for (let i = 0; i < 3; i++) await client.obtenir('/x')
  assert.deepEqual(attentes, []) // 3 demandes : pas d'attente
  horloge += 1000
  // Un visiteur n'attend pas 59 s : « réessayez » ; un import, si.
  await assert.rejects(client.obtenir('/x'), (e) => e.code === 'catalogue.erreurs.occupe')
  await client.obtenir('/x', {}, { attenteMax: Infinity })
  assert.deepEqual(attentes, [59000]) // la 4e attend que la première ait une minute
  statuts.push(429)
  assert.deepEqual(await client.obtenir('/x'), { ok: true }) // 429 puis réussite
  statuts.push(429, 429)
  await assert.rejects(client.obtenir('/x'), (e) => e.code === 'catalogue.erreurs.occupe')
  // Jeton personnel à la place de la clé et du secret
  let entetes = null
  const parJeton = creerClientDiscogs({ ...reglages, cle: '', secret: '', jeton: 'mon-jeton', parMinute: 60 }, { envoyer: async (_u, init) => ((entetes = init.headers), reponse(200, {})) })
  await parJeton.obtenir('/x')
  assert.equal(entetes.authorization, 'Discogs token=mon-jeton')
  const inactif = creerClientDiscogs({ ...reglages, actif: false })
  await assert.rejects(inactif.obtenir('/x'), (e) => e.code === 'catalogue.erreurs.indisponible')
})

test('client : l’arrière-plan laisse une réserve aux visiteurs, sans les bloquer', async () => {
  let horloge = 0
  const attentes = []
  const envoyes = []
  const client = creerClientDiscogs(
    { actif: true, cle: 'k', secret: 's', adresse: 'https://api.discogs.test', agent: 'Moodio/test', parMinute: 6 },
    {
      maintenant: () => horloge,
      // Une attente d'arrière-plan ne se termine que quand le test le décide
      patienter: (ms) => new Promise((fin) => attentes.push({ ms, fin })),
      envoyer: async (url) => (envoyes.push(url.pathname), reponse(200, {})),
    },
  )
  // Réserve de 2 sur 6 : l'arrière-plan en envoie 4, puis patiente
  for (let i = 0; i < 4; i++) await client.obtenir('/fond', {}, { fond: true })
  const cinquieme = client.obtenir('/fond', {}, { fond: true })
  await new Promise((r) => setTimeout(r, 10))
  assert.equal(attentes.length, 1)
  assert.equal(attentes[0].ms, 60000)
  // Pendant ce temps, deux visiteurs passent tout de suite
  await client.obtenir('/visiteur')
  await client.obtenir('/visiteur')
  assert.deepEqual(envoyes, ['/fond', '/fond', '/fond', '/fond', '/visiteur', '/visiteur'])
  // Une minute plus tard, l'arrière-plan reprend
  horloge += 60000
  attentes[0].fin()
  await cinquieme
  assert.equal(envoyes.at(-1), '/fond')
})

test('catalogue de l’accueil : disques Discogs des playlists publiques, pour tous', async () => {
  const morceau = (id, disqueId) => ({ id, titre: 'Titre ' + id, artiste: 'Artiste', disqueId, videoId: null, bpm: null, tonalite: null })
  const creer = async (nav, nom, morceaux, publique) => {
    const p = (await nav.appel('POST', '/playlists', { nom, morceaux })).corps
    if (publique) await nav.appel('PATCH', '/playlists/' + p.id, { estPublique: true })
  }
  const dora = t.nouveau()
  await dora.inscrire('dora@exemple.fr')
  await dora.appel('PUT', '/profil/username', { username: 'dora' })
  await dora.appel('PATCH', '/profil', { estPublic: true })
  const eve = t.nouveau()
  await eve.inscrire('eve@exemple.fr')
  await eve.appel('PUT', '/profil/username', { username: 'eve' })
  await eve.appel('PATCH', '/profil', { estPublic: false })

  const v = t.nouveau()
  assert.deepEqual((await v.appel('GET', '/catalogue/accueil')).corps, []) // aucune playlist publique

  // Publique : 249504 (fiche Discogs), 101 (résumé connu), un id de l'ancienne démo, un morceau sans disque
  await creer(dora, 'Publique', [morceau('a', '249504'), morceau('b', '101'), morceau('c', 'daft-punk-homework'), morceau('d', null), morceau('e', '249504')], true)
  await creer(dora, 'Privée', [morceau('f', '102')], false)
  await creer(eve, 'Profil privé', [morceau('g', '103')], true)

  const r = await v.appel('GET', '/catalogue/accueil') // visiteur sans compte
  assert.equal(r.statut, 200)
  assert.deepEqual(r.corps.map((d) => d.id).sort(), ['101', '249504']) // sans doublon
  assert.equal(r.corps.find((d) => d.id === '249504').title, 'Homework')
  assert.equal(r.corps[0].tracklist, undefined) // des résumés, pas les fiches complètes
  assert.equal((await dora.appel('GET', '/catalogue/accueil')).corps.length, 2) // pareil connecté
  assert.equal((await sansCle.nouveau().appel('GET', '/catalogue/accueil')).statut, 503)
})
