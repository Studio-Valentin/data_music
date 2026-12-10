// =============================================================
// texte.js — Comparer des titres et des noms venus de sources différentes
// (YouTube, rekordbox, Discogs, GetSongBPM).
// =============================================================

// Pour comparer : sans accents, sans ponctuation, en minuscules
export const normaliser = (texte) =>
  String(texte ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

export const sansParentheses = (texte) => String(texte ?? '').replace(/\s*[([].*?[)\]]\s*/g, ' ')

// Mentions qui ne changent pas le morceau (« Remix », « Live », « Dub »…
// sont gardés : c'est une autre version). « LP Version » : sur un maxi, la
// version de l'album, donc l'originale.
const BRUIT = /\s*[([][^)\]]*\b(official|officiel|video|vidéo|clip|audio|lyrics?|hd|hq|original mix|original version|album version|lp version|remaster(ed)?)\b[^)\]]*[)\]]|\s+-\s+(\d{4}\s+)?remaster(ed)?(\s+\d{4})?(\s+version)?$/giu
export const sansBruit = (texte) => String(texte ?? '').replace(BRUIT, ' ')

// Distance de Levenshtein : nombre de lettres à changer pour passer de a à b.
function distance(a, b) {
  let precedente = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i += 1) {
    const ligne = [i]
    for (let j = 1; j <= b.length; j += 1) {
      ligne[j] = Math.min(precedente[j] + 1, ligne[j - 1] + 1, precedente[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    precedente = ligne
  }
  return precedente[b.length]
}

// Entre 0 (rien à voir) et 1 (identique)
export function ressemblance(a, b) {
  const max = Math.max(a.length, b.length)
  if (max === 0 || Math.abs(a.length - b.length) / max > 0.4) return 0
  return 1 - distance(a, b) / max
}

// Le même titre ?
//   'sur'       : identique (aux mentions « Official Video »… près) ;
//   'averifier' : identique sans ce qui est entre parenthèses (une autre
//                 version ?), ou presque identique (faute de frappe) ;
//   null        : différent.
export function memeTitre(a, b) {
  const x = normaliser(sansBruit(a))
  const y = normaliser(sansBruit(b))
  if (!x || !y) return null
  if (x === y) return 'sur'
  const xc = normaliser(sansParentheses(sansBruit(a)))
  const yc = normaliser(sansParentheses(sansBruit(b)))
  if (xc && (xc === yc || ressemblance(xc, yc) >= 0.85)) return 'averifier'
  return null
}

// L'artiste principal : « Massive Attack feat. Shara Nelson » → « massive attack »
export const artistePrincipal = (texte) =>
  normaliser(String(texte ?? '').split(/,|&|\s(?:feat\.?|ft\.?|featuring|vs\.?|x)\s/i)[0]).replace(/^the /, '')

// Le même artiste ? (« Daft Punk » / « Daft Punk (2) » / « The Daft Punk »)
export function memeArtiste(a, b) {
  const x = artistePrincipal(a).replaceAll(' ', '')
  const y = normaliser(String(b ?? '').replace(/\s\(\d+\)$/, '')).replace(/^the /, '').replaceAll(' ', '')
  if (x.length < 2 || y.length < 2) return false
  return x === y || (Math.min(x.length, y.length) >= 4 && (x.includes(y) || y.includes(x))) || ressemblance(x, y) >= 0.85
}
