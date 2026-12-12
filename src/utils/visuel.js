// =============================================================
// visuel.js — Visuels générés (couleurs + initiales).
//
// Quand il n'y a pas d'image (disque, artiste ou label sans visuel chez
// Discogs, playlist, membre sans photo), on fabrique un visuel unique dont
// les couleurs sont calculées à partir de son identifiant. Un même id
// donne donc toujours les mêmes couleurs.
// =============================================================

// Transforme un texte en nombre entre 0 et 359 (une teinte du cercle chromatique).
function nombreDepuis(texte) {
  let n = 0
  for (const c of texte) n = (n * 31 + c.charCodeAt(0)) % 360
  return n
}

// Dégradé CSS à deux teintes, dérivé de l'identifiant.
export function degradeDepuis(id) {
  const teinte = nombreDepuis(id)
  return `linear-gradient(135deg, hsl(${teinte} 65% 45%), hsl(${(teinte + 60) % 360} 70% 25%))`
}

// Initiales (2 lettres max) d'un titre ou d'un nom : "Daft Punk" → "DP".
export function initialesDe(texte) {
  return texte
    .split(/\s+/)
    .slice(0, 2)
    .map((mot) => mot[0])
    .join('')
}
