// =============================================================
// filtrerMorceaux.js — Utiliser les filtres de disques sur des MORCEAUX.
//
// Un morceau relié à un disque hérite de ses genres, styles, pays… Un morceau
// importé n'a pas de disque : on se sert de ce que rekordbox connaît (artiste,
// label, année, genre). Dans les deux cas, on ajoute BPM et tonalité.
// =============================================================
import { GENRES, GENRE_DU_STYLE } from '../data/genres'

const STYLES = new Map(Object.keys(GENRE_DU_STYLE).map((s) => [s.toLowerCase(), s]))
const NOMS_GENRES = new Map(Object.keys(GENRES).map((g) => [g.toLowerCase(), g]))

// Le genre de rekordbox est un texte libre : "House / Techno", "Hip-Hop"…
function genresDepuisTexte(texte) {
  const genres = new Set()
  const styles = new Set()
  const entier = (texte ?? '').trim()
  const morceaux = NOMS_GENRES.has(entier.toLowerCase()) ? [entier] : entier.split(/[/;,|]/)
  for (const brut of morceaux) {
    const nom = brut.trim()
    if (!nom) continue
    const genre = NOMS_GENRES.get(nom.toLowerCase())
    if (genre) {
      genres.add(genre)
      continue
    }
    const style = STYLES.get(nom.toLowerCase()) ?? nom
    styles.add(style)
    if (GENRE_DU_STYLE[style]) genres.add(GENRE_DU_STYLE[style])
  }
  return { genres: [...genres], styles: [...styles] }
}

export function versFiltrable(morceau, disque) {
  const plus = { bpm: morceau.bpm ?? null, tonalite: morceau.tonalite ?? null }
  if (disque) return { ...disque, ...plus }
  return {
    ...genresDepuisTexte(morceau.genre),
    artists: morceau.artiste ? [{ name: morceau.artiste }] : [],
    labels: morceau.label ? [{ name: morceau.label }] : [],
    format: null,
    country: null,
    year: morceau.annee ?? null,
    ...plus,
  }
}
