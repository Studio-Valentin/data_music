// =============================================================
// discogs/convertir.js — Traduire les réponses de Discogs dans le format
// que le site connaît déjà (celui de src/data/demo/releases.json).
//
// Le site ne voit donc jamais le format de Discogs : s'il change, ou si on
// change de source un jour, seul ce fichier est à reprendre.
//
// Un DISQUE complet :
//   { id: '249504', title, artists: [{ id, name }], labels: [{ id, name, catno }],
//     format: '2xLP', country, year, genres, styles,
//     tracklist: [{ position, title, duration? }], videos: [{ uri, title }],
//     image, thumb, discogs: 'https://www.discogs.com/release/249504' }
// Un RÉSUMÉ (pour les grilles et les listes) : les mêmes champs, sans
// tracklist ni vidéos.
//
// Les images ne sont jamais copiées chez nous : on garde seulement leur
// adresse chez Discogs, et le navigateur les affiche depuis Discogs.
// =============================================================

const SITE = 'https://www.discogs.com'
// Supports qu'on préfère afficher, dans cet ordre (« 2xLP », « 7" »…)
const SUPPORTS = ['LP', '12"', '10"', '7"', 'EP', 'Single', 'Maxi-Single', 'Mini-Album']

const texte = (valeur, max = 300) => String(valeur ?? '').trim().slice(0, max)
const id = (valeur) => (valeur === undefined || valeur === null || valeur === '' ? null : String(valeur))
const liste = (valeur) => (Array.isArray(valeur) ? valeur.map((x) => texte(x, 100)).filter(Boolean) : [])
const annee = (valeur) => {
  const n = Number.parseInt(valeur, 10)
  return n > 0 ? n : null // Discogs met 0 quand l'année est inconnue
}

// Discogs distingue les homonymes par un numéro : « John Smith (2) » → « John Smith »
export const nettoyerNom = (nom) => texte(nom).replace(/\s\(\d+\)$/, '')

// Les textes de présentation contiennent des balises Discogs : [a=Daft Punk],
// [l123], [url=…]texte[/url], [b]gras[/b]… On ne garde que le texte lisible.
export function nettoyerProfil(profil) {
  return texte(profil, 4000)
    .replace(/\[url=[^\]]*\]([^[]*)\[\/url\]/gi, '$1')
    .replace(/\[[almr]=([^\]]+)\]/gi, '$1')
    .replace(/\[[almr]\d+\]/gi, '')
    .replace(/\[\/?[biu]\]/gi, '')
    .replace(/\r\n/g, '\n')
    .trim()
    .slice(0, 1500)
}

// [{ name: 'Vinyl', qty: '2', descriptions: ['LP', 'Album'] }] → '2xLP'
export function formatDe(formats) {
  if (!Array.isArray(formats) || !formats.length) return null
  const f = formats.find((x) => x.name === 'Vinyl') ?? formats[0]
  const qte = Number.parseInt(f.qty, 10) > 1 ? `${Number.parseInt(f.qty, 10)}x` : ''
  const support = SUPPORTS.find((s) => (f.descriptions ?? []).includes(s)) ?? f.name
  return texte(qte + support, 40) || null
}
// 'LP, Album' (discographies) ou ['Vinyl', 'LP', 'Album'] (recherche)
const formatDepuisTexte = (valeur) => {
  const morceaux = (Array.isArray(valeur) ? valeur : String(valeur ?? '').split(',')).map((x) => x.trim()).filter(Boolean)
  if (!morceaux.length) return null
  const nom = morceaux[0] === 'Vinyl' ? 'Vinyl' : morceaux[0]
  return formatDe([{ name: nom, descriptions: morceaux }])
}

const artistes = (liste) => (Array.isArray(liste) ? liste : []).map((a) => ({ id: id(a.id), name: nettoyerNom(a.name) })).filter((a) => a.name)
const labels = (liste) =>
  (Array.isArray(liste) ? liste : []).map((l) => ({ id: id(l.id), name: nettoyerNom(l.name), catno: texte(l.catno, 60) })).filter((l) => l.name)

// L'image principale (type 'primary'), sinon la première.
function images(release) {
  const liste = Array.isArray(release.images) ? release.images : []
  const principale = liste.find((i) => i.type === 'primary') ?? liste[0]
  return { image: principale?.uri || release.cover_image || null, thumb: principale?.uri150 || release.thumb || null }
}

// Les pistes : on garde les vrais morceaux (pas les intertitres), et les
// sous-pistes d'un morceau en plusieurs parties. Chaque piste a une position
// unique : elle sert à identifier le morceau dans les playlists.
function pistes(tracklist) {
  const resultat = []
  const vues = new Set()
  const ajouter = (p) => {
    const titre = texte(p.title)
    if (!titre) return
    let position = texte(p.position, 20) || String(resultat.length + 1)
    while (vues.has(position)) position += "'"
    vues.add(position)
    // Durée « 5:31 » (ou « 1:02:10 ») quand Discogs la connaît ; sinon absente.
    const duree = texte(p.duration, 10)
    resultat.push(/^\d{1,2}(:\d{2}){1,2}$/.test(duree) ? { position, title: titre, duration: duree } : { position, title: titre })
  }
  for (const p of Array.isArray(tracklist) ? tracklist : []) {
    if (p.type_ === 'heading') continue
    if (Array.isArray(p.sub_tracks) && p.sub_tracks.length) p.sub_tracks.forEach(ajouter)
    else ajouter(p)
  }
  return resultat
}

// /releases/{id} → disque complet
export function versDisque(r) {
  return {
    ...versResume(r),
    tracklist: pistes(r.tracklist),
    videos: (Array.isArray(r.videos) ? r.videos : [])
      .map((v) => ({ uri: texte(v.uri, 200), title: texte(v.title) }))
      .filter((v) => /^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(v.uri)),
  }
}

// /releases/{id} ou « basic_information » d'une collection → résumé
export function versResume(r) {
  return {
    id: String(r.id),
    title: texte(r.title),
    artists: artistes(r.artists),
    labels: labels(r.labels),
    format: formatDe(r.formats),
    country: texte(r.country, 60) || null,
    year: annee(r.year),
    genres: liste(r.genres),
    styles: liste(r.styles),
    ...images(r),
    discogs: `${SITE}/release/${r.id}`,
  }
}

// Un résultat de /database/search (type 'release') → résumé.
// Le titre arrive sous la forme « Artiste - Titre ».
export function versResumeRecherche(r) {
  const [artiste, ...reste] = texte(r.title).split(' - ')
  const titre = reste.length ? reste.join(' - ') : artiste
  return {
    id: String(r.id),
    title: titre,
    artists: reste.length ? [{ id: null, name: nettoyerNom(artiste) }] : [],
    labels: liste(r.label).slice(0, 1).map((name) => ({ id: null, name: nettoyerNom(name), catno: texte(r.catno, 60) })),
    format: formatDepuisTexte(r.format),
    country: texte(r.country, 60) || null,
    year: annee(r.year),
    genres: liste(r.genre),
    styles: liste(r.style),
    image: r.cover_image || null,
    thumb: r.thumb || null,
    discogs: `${SITE}/release/${r.id}`,
  }
}

// Une ligne de discographie (/artists/{id}/releases ou /labels/{id}/releases) → résumé.
// Pour un « master » (toutes les éditions d'un album), on renvoie l'édition principale.
export function versResumeDiscographie(r, { label } = {}) {
  const idDisque = r.type === 'master' ? r.main_release : r.id
  if (!idDisque) return null
  return {
    id: String(idDisque),
    title: texte(r.title),
    artists: r.artist ? [{ id: null, name: nettoyerNom(r.artist) }] : [],
    labels: label ? [{ id: id(label.id), name: label.name, catno: texte(r.catno, 60) }] : r.label ? [{ id: null, name: nettoyerNom(r.label), catno: texte(r.catno, 60) }] : [],
    format: formatDepuisTexte(r.format),
    country: null,
    year: annee(r.year),
    genres: [],
    styles: [],
    image: null,
    thumb: r.thumb || null,
    discogs: `${SITE}/release/${idDisque}`,
  }
}

// /artists/{id} ou /labels/{id} → fiche
export function versEntite(e, type) {
  return {
    id: String(e.id),
    name: nettoyerNom(e.name),
    profile: nettoyerProfil(e.profile), // en anglais (c'est la langue de Discogs)
    image: (Array.isArray(e.images) && (e.images.find((i) => i.type === 'primary') ?? e.images[0])?.uri150) || null,
    discogs: `${SITE}/${type === 'artiste' ? 'artist' : 'label'}/${e.id}`,
  }
}

// La miniature d'un résultat de recherche (pochette, photo d'artiste, logo
// de label). Sans image, Discogs renvoie une image vide (« spacer.gif ») : on l'ignore.
const miniature = (r) => [r.thumb, r.cover_image].find((u) => typeof u === 'string' && /^https?:\/\//.test(u) && !u.includes('spacer.gif')) ?? null

// Un résultat de recherche → suggestion pour la barre de recherche
export function versSuggestion(r) {
  const image = miniature(r)
  if (r.type === 'artist') return { type: 'artiste', id: String(r.id), libelle: nettoyerNom(r.title), image }
  if (r.type === 'label') return { type: 'label', id: String(r.id), libelle: nettoyerNom(r.title), image }
  if (r.type === 'release') {
    const resume = versResumeRecherche(r)
    return { type: 'disque', id: resume.id, libelle: resume.title, artiste: resume.artists[0]?.name ?? '', annee: resume.year, image }
  }
  return null // « master » : on passe par ses éditions
}
