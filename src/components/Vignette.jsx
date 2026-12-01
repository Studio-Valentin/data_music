// =============================================================
// Vignette.jsx — Petit visuel généré (carré ou rond) avec initiales.
//
// Sert dans les listes compactes (ex. suggestions de la recherche).
// Props :
//   id      : identifiant (détermine les couleurs)
//   texte   : texte dont on tire les initiales
//   forme   : 'carre' (pochette, label) | 'rond' (artiste)
// =============================================================
import { degradeDepuis, initialesDe } from '../utils/visuel'

export default function Vignette({ id, texte, forme = 'carre' }) {
  return (
    <span
      className={`vignette vignette--${forme}`}
      style={{ background: degradeDepuis(id) }}
      aria-hidden="true" // décoratif : le nom est écrit à côté
    >
      {initialesDe(texte)}
    </span>
  )
}
