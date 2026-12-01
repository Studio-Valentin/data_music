// =============================================================
// texte.js — Petites fonctions pour comparer des textes.
// =============================================================

// Met un texte en minuscules et retire les accents,
// pour que "pénélope" trouve aussi "Penelope".
export function normaliser(texte) {
  return texte.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

// Version "mots seuls" : sans ponctuation, espaces simples, entourée d'espaces.
// " daft punk around the world " → permet de chercher des mots entiers
// (" world " ne trouvera pas " worldwide ").
export function mots(texte) {
  return ' ' + normaliser(texte).replace(/[^a-z0-9]+/g, ' ').trim() + ' '
}
