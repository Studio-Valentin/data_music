// =============================================================
// vinyle.js — Retrouver un morceau importé parmi nos disques.
//
// On compare le titre et l'artiste avec chaque piste du catalogue et on calcule
// un score entre 0 (rien à voir) et 1 (identique) :
//   'sur'       → « Trouvé en vinyle », relié d'office : le titre est identique
//   'averifier' → proposé, à confirmer : le titre ressemble (« Teardrops » / « Teardrop »)
// Les textes sont d'abord nettoyés ("Around The World (Official Video) [HD]").
// =============================================================
import { mots } from './texte'
import { morceauDepuisPiste } from './morceaux'

const SCORE_SUR = 0.92
const SCORE_A_VERIFIER = 0.78
// Mentions qui ne changent pas le morceau. ("Remix", "Live", "Dub"… sont gardés :
// c'est une autre version.)
const BRUIT = /\b(official|video|audio|lyrics?|hd|hq|remaster(ed)?|original mix|album version|\d{4} remaster(ed)?)\b/g

export function nettoyer(texte) {
  return mots(mots(texte).replace(BRUIT, ' ')).trim()
}

// Distance de Levenshtein : nombre de lettres à changer pour passer de a à b.
export function distance(a, b) {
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

function ressemblance(a, b) {
  const max = Math.max(a.length, b.length)
  if (max === 0) return 0
  // Longueurs trop différentes : inutile de calculer.
  if (Math.abs(a.length - b.length) / max > 0.4) return 0
  return 1 - distance(a, b) / max
}

// "Massive Attack feat. Shara Nelson" → "massive attack"
const artistePrincipal = (texte) => nettoyer(texte.split(/\b(?:feat\.?|ft\.?|featuring)\b/i)[0])

// Prépare le catalogue une seule fois (la comparaison se fait ensuite vite).
export function preparerCatalogue(disques) {
  return disques.flatMap((disque) => {
    const artiste = artistePrincipal(disque.artists.map((a) => a.name).join(' '))
    return disque.tracklist.map((piste) => ({ disque, piste, artiste, titre: nettoyer(piste.title) }))
  })
}

// Renvoie { disque, piste, niveau } ou null.
export function trouverVinyle(morceau, catalogue) {
  const titre = nettoyer(morceau.titre)
  const artiste = artistePrincipal(morceau.artiste)
  if (!titre || !artiste) return null
  let meilleur = null
  for (const c of catalogue) {
    const scoreArtiste = ressemblance(artiste, c.artiste)
    if (scoreArtiste < 0.7) continue
    const scoreTitre = ressemblance(titre, c.titre)
    if (scoreTitre < 0.7) continue
    const score = 0.6 * scoreTitre + 0.4 * scoreArtiste
    if (!meilleur || score > meilleur.score) meilleur = { ...c, score }
  }
  if (!meilleur || meilleur.score < SCORE_A_VERIFIER) return null
  return { disque: meilleur.disque, piste: meilleur.piste, niveau: meilleur.titre === titre && meilleur.score >= SCORE_SUR ? 'sur' : 'averifier' }
}

// Le morceau devient celui du disque, en gardant le BPM et la tonalité importés.
export function relierAuVinyle(morceau, { disque, piste }) {
  const { bpm, tonalite, sourceBpm, genre, label } = morceau
  return { ...morceauDepuisPiste(disque, piste), bpm, tonalite, sourceBpm, genre, label }
}
