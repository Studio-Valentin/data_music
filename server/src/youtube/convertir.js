// =============================================================
// youtube/convertir.js — Des données YouTube aux morceaux du site.
//
// YouTube ne connaît pas « l'artiste » et « le titre » : seulement le nom de
// la vidéo et celui de la chaîne. On les déduit des habitudes courantes :
//   - « Artiste - Titre (Official Video) » ;
//   - chaîne « Artiste - Topic » (pistes mises en ligne par les labels) ;
//   - sinon, la chaîne tient lieu d'artiste.
// =============================================================

// Mentions qui ne font pas partie du titre
const BRUIT = /\s*[([][^)\]]*\b(official|officiel|clip|video|vidéo|audio|visuali[sz]er|lyrics?|hd|hq|4k)\b[^)\]]*[)\]]/giu

const nomDeChaine = (chaine) =>
  String(chaine ?? '')
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/\s*VEVO$/i, '')
    .replace(/\s+Official$/i, '')
    .trim()

export function artisteEtTitre(titreVideo, chaine) {
  const propre = String(titreVideo ?? '').replace(BRUIT, '').replace(/\s+/g, ' ').trim() || String(titreVideo ?? '').trim()
  const parties = propre.split(/\s+[-–—]\s+/)
  if (!/\s-\sTopic$/i.test(chaine ?? '') && parties.length > 1) {
    return { artiste: parties[0], titre: parties.slice(1).join(' - ') }
  }
  return { artiste: nomDeChaine(chaine), titre: propre }
}

export function versMorceau(videoId, titreVideo, chaine) {
  const { artiste, titre } = artisteEtTitre(titreVideo, chaine)
  return {
    id: `yt:${videoId}`,
    titre: titre.slice(0, 300) || videoId,
    artiste: artiste.slice(0, 300),
    disqueId: null,
    disqueTitre: null,
    position: null,
    annee: null,
    videoId,
  }
}

// L'identifiant d'une playlist, dans n'importe quel lien YouTube.
export function idPlaylist(lien) {
  let url
  try {
    url = new URL(String(lien ?? '').trim())
  } catch {
    return null
  }
  const hote = url.hostname.replace(/^(www|m|music)\./, '')
  if (hote !== 'youtube.com' && hote !== 'youtu.be') return null
  const id = url.searchParams.get('list')
  return id && /^[\w-]{10,64}$/.test(id) ? id : null
}

// Les résultats de recherche arrivent avec des « &amp; », « &#39; »…
const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const decoder = (texte) =>
  String(texte ?? '').replace(/&(#x?[0-9a-f]+|\w+);/gi, (tout, code) => {
    if (code[0] !== '#') return ENTITES[code.toLowerCase()] ?? tout
    const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : Number(code.slice(1))
    return n <= 0x10ffff ? String.fromCodePoint(n) : tout
  })

// Pour comparer : sans accents, sans ponctuation, en minuscules
export const normaliser = (texte) =>
  String(texte ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
const sansParentheses = (texte) => String(texte ?? '').replace(/\s*[([].*?[)\]]\s*/g, ' ')

// Parmi les résultats de recherche, le premier qui est bien CE morceau : le
// titre de la vidéo contient celui du morceau, et l'artiste apparaît dans le
// titre ou le nom de la chaîne. Rien de convaincant → null (mieux vaut le
// silence qu'un autre morceau).
export function choisirResultat(resultats, artiste, titre) {
  const cherche = normaliser(sansParentheses(titre)) || normaliser(titre)
  const premierArtiste = normaliser(String(artiste ?? '').split(/,|&| feat\.? | ft\.? /i)[0]).replaceAll(' ', '')
  if (!cherche) return null
  for (const r of resultats ?? []) {
    const nom = decoder(r.snippet?.title)
    const chaine = decoder(r.snippet?.channelTitle)
    if (!r.id?.videoId || !` ${normaliser(nom)} `.includes(` ${cherche} `)) continue
    if (premierArtiste && !normaliser(`${nom} ${chaine}`).replaceAll(' ', '').includes(premierArtiste)) continue
    return r.id.videoId
  }
  return null
}
