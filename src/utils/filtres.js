// =============================================================
// filtres.js — Outils de filtre et de tri, partagés par :
// la page Recherche, Collection / Wantlist, les playlists
// et les discographies des fiches artiste et label.
//
// Un "filtre" est un objet qui décrit ce que l'utilisateur a choisi, ex. :
//   { style: ['House', 'Acid House'], pays: ['France'], anneeMin: 1990 }
//
// Les filtres sont CUMULATIFS :
//   - plusieurs choix dans un même critère s'additionnent (« l'un OU l'autre ») :
//     style House + Acid House → les disques House ET les disques Acid House ;
//   - des critères différents se combinent (« et ») :
//     style House + pays France → les disques House sortis en France.
// Un critère sans choix ne filtre rien.
// =============================================================

import { ordreTonalite } from './tonalite'

// Liste des critères proposés dans le panneau de filtres.
// Le nom sert aussi de clé dans l'URL (?style=House&style=Acid+House).
// (tonalité : seulement pour les morceaux importés ; le critère n'apparaît pas s'il est vide)
export const CRITERES = ['genre', 'style', 'tonalite', 'format', 'artiste', 'label', 'pays']
// Les critères « entre un minimum et un maximum ».
export const BORNES = ['anneeMin', 'anneeMax', 'bpmMin', 'bpmMax']

// Pour chaque critère, comment lire la ou les valeurs d'un disque.
// (Un disque peut avoir plusieurs genres, d'où les tableaux.)
const LECTEURS = {
  tonalite: (d) => [d.tonalite].filter(Boolean),
  format: (d) => [d.format].filter(Boolean),
  artiste: (d) => d.artists.map((a) => a.name),
  label: (d) => d.labels.map((l) => l.name),
  pays: (d) => [d.country].filter(Boolean),
  genre: (d) => d.genres,
  style: (d) => d.styles,
}

// Valeurs choisies pour un critère, toujours sous forme de tableau.
// (Accepte aussi une valeur seule, pour les anciens liens ?genre=Jazz.)
export function choisis(filtres, critere) {
  const valeur = filtres[critere]
  if (Array.isArray(valeur)) return valeur
  return valeur ? [valeur] : []
}

// La valeur est-elle entre les bornes ? Une valeur inconnue ne passe pas une borne.
function entre(valeur, min, max) {
  if (!min && !max) return true
  if (valeur == null) return false
  return (!min || valeur >= Number(min)) && (!max || valeur <= Number(max))
}

// Le disque respecte-t-il les filtres ?
// "sauf" permet d'ignorer un critère : utile pour compter les choix
// possibles d'un critère sans qu'il se limite lui-même.
export function correspond(disque, filtres, sauf = null) {
  for (const critere of CRITERES) {
    if (critere === sauf) continue
    const voulus = choisis(filtres, critere)
    if (voulus.length && !LECTEURS[critere](disque).some((v) => voulus.includes(v))) return false
  }
  return entre(disque.year, filtres.anneeMin, filtres.anneeMax) && entre(disque.bpm, filtres.bpmMin, filtres.bpmMax)
}

// Ne garde que les disques qui respectent les filtres choisis.
export function appliquerFiltres(disques, filtres) {
  return disques.filter((d) => correspond(d, filtres))
}

// Construit les choix proposés pour chaque critère, avec leur nombre de résultats :
//   { style: [{ valeur: 'House', nombre: 3 }, …], …, anneeMin, anneeMax }
// Le nombre tient compte des AUTRES critères déjà choisis (si je choisis
// le pays France, les styles affichent combien de disques français ils ont).
// Ainsi, le panneau ne propose que des options qui donnent des résultats.
// Astuce : on peut passer un même disque plusieurs fois (un par morceau
// d'une playlist) pour compter des morceaux plutôt que des disques.
export function extraireOptions(disques, filtres = {}) {
  const options = {}
  for (const critere of CRITERES) {
    const compte = new Map()
    for (const disque of disques) {
      if (!correspond(disque, filtres, critere)) continue
      for (const valeur of new Set(LECTEURS[critere](disque))) compte.set(valeur, (compte.get(valeur) ?? 0) + 1)
    }
    // Une valeur choisie reste toujours affichée (pour pouvoir la décocher), même à 0.
    for (const valeur of choisis(filtres, critere)) if (!compte.has(valeur)) compte.set(valeur, 0)
    options[critere] = [...compte].map(([valeur, nombre]) => ({ valeur, nombre })).sort((a, b) => (critere === 'tonalite' ? ordreTonalite(a.valeur, b.valeur) : a.valeur.localeCompare(b.valeur)))
  }
  const annees = disques.map((d) => d.year).filter(Boolean)
  options.anneeMin = annees.length ? Math.min(...annees) : null
  options.anneeMax = annees.length ? Math.max(...annees) : null
  const bpms = disques.map((d) => d.bpm).filter(Boolean)
  options.bpmMin = bpms.length ? Math.floor(Math.min(...bpms)) : null
  options.bpmMax = bpms.length ? Math.ceil(Math.max(...bpms)) : null
  return options
}

// Options de tri proposées dans les listes.
export const TRIS = ['pertinence', 'anneeDesc', 'anneeAsc', 'titre', 'artiste']

// Renvoie une COPIE triée (on ne modifie jamais la liste d'origine).
// "extra" permet d'ajouter un tri spécifique (ex. par note dans le profil).
export function trier(disques, critere, extra = {}) {
  const copie = [...disques]
  const comparateurs = {
    anneeDesc: (a, b) => b.year - a.year,
    anneeAsc: (a, b) => a.year - b.year,
    titre: (a, b) => a.title.localeCompare(b.title),
    artiste: (a, b) => (a.artists[0]?.name ?? '').localeCompare(b.artists[0]?.name ?? ''),
    ...extra,
  }
  const comparer = comparateurs[critere]
  return comparer ? copie.sort(comparer) : copie // "pertinence" : ordre d'origine
}

// Indique si au moins un filtre est actif (pour afficher "Réinitialiser").
export function filtresActifs(filtres) {
  return CRITERES.some((c) => choisis(filtres, c).length > 0) || BORNES.some((b) => Boolean(filtres[b]))
}
