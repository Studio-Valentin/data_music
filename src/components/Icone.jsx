// =============================================================
// Icone.jsx — Les icônes du lecteur, dessinées en SVG.
//
// Des caractères comme ⏮ ⏸ 🔀 changent d'allure d'un téléphone à l'autre
// (certains deviennent des « emojis » en couleur). Dessinées ainsi, elles
// sont identiques partout, nettes à toute taille, et prennent la couleur
// du texte. Elles sont décoratives : le libellé est sur le bouton.
// =============================================================
const TRAITS = {
  lecture: <path d="M8 5.5v13l11-6.5z" fill="currentColor" />,
  pause: <path d="M7 5h3.5v14H7zM13.500 5H17v14h-3.5z" fill="currentColor" />,
  precedent: <path d="M6 5h2.5v14H6zM19 5.500v13L9.500 12z" fill="currentColor" />,
  suivant: <path d="M15.500 5H18v14h-2.500zM5 5.500v13l9.500-6.500z" fill="currentColor" />,
  aleatoire: <path d="M3 7h3.500c5 0 6 10 11 10H21M3 17h3.500c2 0 3.200-1.600 4.300-3.500M13.200 10.500C14.300 8.600 15.500 7 17.500 7H21M18 4l3 3-3 3M18 14l3 3-3 3" />,
  son: <path d="M4 9.500v5h3.500l5 4v-13l-5 4zM16 9a4 4 0 0 1 0 6M18.500 6.500a7.500 7.500 0 0 1 0 11" />,
  muet: <path d="M4 9.500v5h3.500l5 4v-13l-5 4zM16 9.500l5 5M21 9.500l-5 5" />,
  file: <path d="M4 7h16M4 12h16M4 17h16" />,
  fermer: <path d="M6 6l12 12M18 6L6 18" />,
}

export default function Icone({ nom, taille = 22 }) {
  return (
    <svg viewBox="0 0 24 24" width={taille} height={taille} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {TRAITS[nom]}
    </svg>
  )
}
