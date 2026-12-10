// =============================================================
// YouTube : recherche de vidéo, import de playlist, revérification.
// Aucun appel au vrai YouTube : un faux répond dans le format de l'API.
// =============================================================
import { after, before, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { preparer } from './outils.js'
import { artisteEtTitre, choisirResultat, idPlaylist } from '../src/youtube/convertir.js'
import { TITRE_RETIRE } from '../src/youtube/service.js'

const CLE = 'cle-de-test-youtube'
const PL = 'PLfausse0123456789'
const appels = []
let mode = 'normal' // 'quota' | 'refus'
let supprimees = new Set()
const reponse = (statut, corps) => new Response(JSON.stringify(corps), { status: statut, headers: { 'content-type': 'application/json' } })
const video = (videoId, title, chaine) => ({ snippet: { title, videoOwnerChannelTitle: chaine, resourceId: { videoId } } })
const TITRES = { aaaaaaaaaaa: ['Daft Punk - Around The World (Official Video)', 'Daft Punk'], bbbbbbbbbbb: ['Teardrop', 'Massive Attack - Topic'] }

async function fauxYouTube(url, init) {
  appels.push({ chemin: url.pathname.replace('/youtube/v3', ''), parametres: Object.fromEntries(url.searchParams), entetes: init.headers })
  if (mode === 'quota') return reponse(403, { error: { errors: [{ reason: 'quotaExceeded' }] } })
  if (mode === 'refus') return reponse(403, { error: { errors: [{ reason: 'forbidden' }], details: [{ reason: 'API_KEY_IP_ADDRESS_BLOCKED' }] } })
  const chemin = url.pathname.replace('/youtube/v3', '')
  const p = url.searchParams
  if (chemin === '/search')
    return reponse(200, {
      items: [
        { id: { videoId: 'xxxxxxxxxxx' }, snippet: { title: 'Autre chose', channelTitle: 'Quelqu’un' } },
        ...(p.get('q').includes('Teardrop') ? [{ id: { videoId: 'bbbbbbbbbbb' }, snippet: { title: 'Teardrop', channelTitle: 'Massive Attack - Topic' } }] : []),
      ],
    })
  if (chemin === '/playlists') return reponse(200, { items: p.get('id') === PL ? [{ snippet: { title: 'Ma sélection' } }] : [] })
  if (chemin === '/playlistItems') {
    if (!p.get('pageToken'))
      return reponse(200, { nextPageToken: 'p2', items: [video('aaaaaaaaaaa', ...TITRES.aaaaaaaaaaa), video('ccccccccccc', 'Private video', undefined)] })
    return reponse(200, { items: [video('bbbbbbbbbbb', ...TITRES.bbbbbbbbbbb), video('aaaaaaaaaaa', ...TITRES.aaaaaaaaaaa)] })
  }
  if (chemin === '/videos')
    return reponse(200, {
      items: p
        .get('id')
        .split(',')
        .filter((id) => TITRES[id] && !supprimees.has(id))
        .map((id) => ({ id, snippet: { title: TITRES[id][0] + ' [HD]', channelTitle: TITRES[id][1] } })),
    })
  return reponse(404, { error: {} })
}

let t, sans, n
before(async () => {
  t = await preparer({ YOUTUBE_API_KEY: CLE, YOUTUBE_RECHERCHES_PAR_JOUR: '5', YOUTUBE_RECHERCHES_PAR_MEMBRE: '3' }, { envoyerYouTube: fauxYouTube })
  n = t.nouveau()
  await n.inscrire('youtube@exemple.fr')
})
after(() => t.fermer())
beforeEach(() => {
  appels.length = 0
  mode = 'normal'
})

const chercher = (qui, artiste, titre) => qui.appel('GET', `/youtube/recherche?artiste=${encodeURIComponent(artiste)}&titre=${encodeURIComponent(titre)}`)

test('liens de playlist reconnus', () => {
  for (const lien of [`https://www.youtube.com/playlist?list=${PL}`, `https://music.youtube.com/playlist?list=${PL}&si=x`, `https://youtu.be/aaaaaaaaaaa?list=${PL}`]) assert.equal(idPlaylist(lien), PL)
  for (const lien of ['https://exemple.fr/playlist?list=' + PL, 'https://www.youtube.com/watch?v=aaaaaaaaaaa', 'n’importe quoi', '']) assert.equal(idPlaylist(lien), null)
})

test('artiste et titre déduits', () => {
  assert.deepEqual(artisteEtTitre('Daft Punk - Around The World (Official Video)', 'Daft Punk'), { artiste: 'Daft Punk', titre: 'Around The World' })
  assert.deepEqual(artisteEtTitre('Teardrop', 'Massive Attack - Topic'), { artiste: 'Massive Attack', titre: 'Teardrop' })
  assert.deepEqual(artisteEtTitre('Windowlicker (Remix)', 'AphexTwinVEVO'), { artiste: 'AphexTwin', titre: 'Windowlicker (Remix)' })
})

test('résultat de recherche : seulement le bon morceau', () => {
  const r = (id, title, channelTitle) => ({ id: { videoId: id }, snippet: { title, channelTitle } })
  const liste = [r('1', 'Teardrop', 'Un autre groupe'), r('2', 'Massive Attack &amp; Co - Teardrop', 'x')]
  assert.equal(choisirResultat(liste, 'Massive Attack', 'Teardrop (Radio Edit)'), '2')
  assert.equal(choisirResultat(liste, 'Massive Attack', 'Angel'), null)
})

test('recherche : membres seulement, mise en commun, quota', async () => {
  assert.equal((await chercher(t.nouveau(), 'Massive Attack', 'Teardrop')).statut, 401)

  const un = await chercher(n, 'Massive Attack', 'Teardrop')
  assert.deepEqual(un.corps, { videoId: 'bbbbbbbbbbb' })
  assert.equal(appels[0].entetes['x-goog-api-key'], CLE)
  assert.ok(!JSON.stringify(appels[0].parametres).includes(CLE), 'la clé ne va pas dans l’adresse')

  // Un autre membre : aucune nouvelle recherche
  const autre = t.nouveau()
  await autre.inscrire('youtube2@exemple.fr')
  assert.deepEqual((await chercher(autre, 'massive attack', 'TEARDROP')).corps, { videoId: 'bbbbbbbbbbb' })
  assert.equal(appels.length, 1)

  // Rien de convaincant : gardé aussi
  assert.deepEqual((await chercher(n, 'X', 'Inconnu 1')).corps, { videoId: null })
  assert.deepEqual((await chercher(n, 'X', 'Inconnu 1')).corps, { videoId: null })
  assert.equal(appels.length, 2)

  // Limite par membre (3), puis limite du site (5)
  await chercher(n, 'X', 'Inconnu 2')
  assert.deepEqual((await chercher(n, 'X', 'Inconnu 3')).corps, { videoId: null, limite: true })
  await chercher(autre, 'X', 'Inconnu 4')
  await chercher(autre, 'X', 'Inconnu 5')
  assert.deepEqual((await chercher(autre, 'X', 'Inconnu 6')).corps, { videoId: null, limite: true })
  assert.equal(appels.length, 5)
})

test('quota refusé par YouTube, clé refusée', async () => {
  const frais = t.nouveau()
  await frais.inscrire('youtube3@exemple.fr')
  await t.base('catalogue_cache').where('cle', 'like', 'youtube-quota:%').del()
  mode = 'refus'
  const refus = await chercher(frais, 'X', 'Refusé')
  assert.equal(refus.statut, 503)
  assert.equal(refus.corps.erreur, 'youtube.erreurs.indisponible')
  mode = 'quota'
  assert.deepEqual((await chercher(frais, 'X', 'Épuisé')).corps, { videoId: null, limite: true })
  mode = 'normal'
  assert.deepEqual((await chercher(frais, 'X', 'Après')).corps, { videoId: null, limite: true })
  await t.base('catalogue_cache').where('cle', 'like', 'youtube-quota:%').del()
})

test('import d’une playlist : lecture, création, puis revérification', async () => {
  assert.equal((await t.nouveau().appel('POST', '/youtube/playlist', { lien: `https://youtube.com/playlist?list=${PL}` })).statut, 401)
  assert.equal((await n.appel('POST', '/youtube/playlist', { lien: 'https://exemple.fr' })).corps.erreur, 'youtube.erreurs.lien')
  assert.equal((await n.appel('POST', '/youtube/playlist', { lien: 'https://youtube.com/playlist?list=PLinconnue00000' })).corps.erreur, 'youtube.erreurs.introuvable')

  const r = await n.appel('POST', '/youtube/playlist', { lien: `https://youtube.com/playlist?list=${PL}` })
  assert.equal(r.statut, 200)
  assert.equal(r.corps.nom, 'Ma sélection')
  assert.equal(r.corps.ignores, 2) // la vidéo privée et le doublon
  assert.deepEqual(r.corps.morceaux.map((m) => [m.id, m.artiste, m.titre]), [
    ['yt:aaaaaaaaaaa', 'Daft Punk', 'Around The World'],
    ['yt:bbbbbbbbbbb', 'Massive Attack', 'Teardrop'],
  ])

  const creee = await n.appel('POST', '/playlists', { nom: r.corps.nom, morceaux: r.corps.morceaux, origine: 'youtube' })
  assert.equal(creee.statut, 201)
  assert.equal(creee.corps.origine, 'youtube')
  // Le même morceau relié à un vinyle (autre identifiant) garde la vidéo
  const reliee = await n.appel('POST', '/playlists', { nom: 'Reliée', morceaux: [{ ...r.corps.morceaux[1], id: 'disque:A1', titre: 'Titre du vinyle' }] })

  // Rien à revérifier avant 25 jours
  appels.length = 0
  await t.app.youtube.rafraichir()
  assert.equal(appels.length, 0)

  // 26 jours plus tard, une des deux vidéos a disparu
  await t.base('youtube_videos').update({ verifie_le: new Date(Date.now() - 26 * 24 * 3600 * 1000) })
  supprimees = new Set(['bbbbbbbbbbb'])
  await t.app.youtube.rafraichir()
  const apres = (await n.appel('GET', `/playlists/${creee.corps.id}`)).corps.morceaux
  assert.deepEqual(apres.map((m) => [m.titre, m.artiste, m.videoId]), [
    ['Around The World', 'Daft Punk', 'aaaaaaaaaaa'],
    [TITRE_RETIRE, '', null],
  ])
  const liee = (await n.appel('GET', `/playlists/${reliee.corps.id}`)).corps.morceaux[0]
  assert.deepEqual([liee.titre, liee.videoId], ['Titre du vinyle', null])
  assert.deepEqual((await t.base('youtube_videos').select('video_id')).map((l) => l.video_id), ['aaaaaaaaaaa'])
  supprimees = new Set()
})

test('recherches périmées effacées', async () => {
  await t.base('catalogue_cache').where('cle', 'like', 'youtube:%').update({ maj_le: new Date(Date.now() - 30 * 24 * 3600 * 1000) })
  await t.app.youtube.menage()
  assert.equal((await t.base('catalogue_cache').where('cle', 'like', 'youtube:%')).length, 0)
})

test('sans clé : désactivé', async () => {
  await t.fermer()
  sans = await preparer()
  const v = sans.nouveau()
  await v.inscrire('sans@exemple.fr')
  assert.deepEqual((await v.appel('GET', '/youtube/etat')).corps, { youtube: false })
  assert.equal((await chercher(v, 'a', 'b')).statut, 503)
  await sans.fermer()
  t = { fermer: async () => {} }
})
