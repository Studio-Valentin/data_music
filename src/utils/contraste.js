// =============================================================
// contraste.js — Calcul du contraste entre deux couleurs (WCAG 2.2).
//
// Utilisé à deux endroits :
// - la page /styleguide, qui affiche le contraste de chaque jeton ;
// - le script `npm run contrastes`, qui bloque si un jeton descend
//   sous le minimum (voir scripts/contrastes.mjs).
//
// Le contraste va de 1:1 (même couleur) à 21:1 (noir sur blanc).
// Minimums WCAG : 4,5:1 pour un texte courant, 3:1 pour un grand
// texte, une bordure de champ ou un anneau de focus.
// =============================================================

// "#d84d35" ou "#fff" → [216, 77, 53]
export function hexVersRgb(hex) {
  let h = hex.trim().replace('#', '')
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  if (!/^[0-9a-f]{6}$/i.test(h)) throw new Error(`Couleur non lisible : ${hex}`)
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))
}

// Luminance relative : la "clarté" perçue d'une couleur, de 0 (noir)
// à 1 (blanc). Formule officielle WCAG (canaux linéarisés, puis
// pondérés : l'œil est plus sensible au vert qu'au bleu).
export function luminance(hex) {
  const [r, g, b] = hexVersRgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

// Rapport de contraste entre deux couleurs, ex. 4.53
export function contraste(hexA, hexB) {
  const [clair, fonce] = [luminance(hexA), luminance(hexB)].sort((a, b) => b - a)
  return (clair + 0.05) / (fonce + 0.05)
}

// Les paires de jetons à vérifier : [premier plan, fond, minimum, usage].
// Si tu ajoutes un jeton de couleur qui porte du texte ou un contour,
// ajoute sa paire ici : le script le vérifiera dans les deux thèmes.
export const PAIRES = [
  ['--texte', '--fond', 4.5, 'Texte principal'],
  ['--texte', '--surface', 4.5, 'Texte sur une carte'],
  ['--texte', '--surface-2', 4.5, 'Texte sur un élément survolé'],
  ['--texte-doux', '--fond', 4.5, 'Texte secondaire'],
  ['--texte-doux', '--surface', 4.5, 'Texte secondaire sur une carte'],
  ['--texte-doux', '--surface-2', 4.5, 'Texte secondaire survolé'],
  ['--sur-texte', '--texte', 4.5, 'Bouton principal'],
  ['--sur-texte', '--survol-fonce', 4.5, 'Bouton principal survolé'],
  ['--sur-texte', '--danger', 4.5, 'Bouton destructif'],
  ['--accent-texte', '--fond', 4.5, 'Texte en accent'],
  ['--accent-texte', '--surface', 4.5, 'Texte en accent sur une carte'],
  ['--danger', '--fond', 4.5, "Message d'erreur"],
  ['--danger', '--surface', 4.5, "Message d'erreur sur une carte"],
  ['--succes', '--fond', 4.5, 'Message de succès'],
  ['--succes', '--surface', 4.5, 'Message de succès sur une carte'],
  ['--accent', '--fond', 3, 'Signal : focus, en cours'],
  ['--accent', '--surface', 3, 'Signal sur une carte'],
  ['--trait-champ', '--fond', 3, "Bordure d'un champ"],
  ['--trait-champ', '--surface', 3, "Bordure d'un champ sur une carte"],
]
