// =============================================================
// Icone.jsx — Le jeu d'icônes du kit Moodio, dessiné en SVG.
//
// Des caractères comme ▶ ✕ 🔒 changent d'allure d'un téléphone à
// l'autre (certains deviennent des « emojis » en couleur). Dessinées
// ainsi, elles sont identiques partout, nettes à toute taille, et
// prennent la couleur du texte (currentColor).
//
// Règles du kit : grille de 24, trait de 1,75 px, bouts arrondis.
// Une icône est DÉCORATIVE (aria-hidden) : le texte qui l'accompagne,
// ou l'aria-label du bouton, dit ce qu'elle fait.
//
// Utilisation : <Icone nom="ajouter" taille={18} />
// =============================================================
const TRAITS = {
  // Lecture
  lecture: <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none" />,
  pause: <path d="M9 5v14M15 5v14" />,
  precedent: <path d="M17 6l-8 6 8 6zM7 6v12" />,
  suivant: <path d="M7 6l8 6-8 6zM17 6v12" />,
  aleatoire: <path d="M16 4h4v4M4 20L20 4M20 16v4h-4M15 15l5 5M4 4l5 5" />,
  son: <path d="M4 10v4h4l5 4V6L8 10H4zM16.5 9a4 4 0 0 1 0 6" />,
  muet: <path d="M4 10v4h4l5 4V6L8 10H4zM16 10l4 4M20 10l-4 4" />,
  file: <path d="M4 6h12M4 12h12M4 18h8M18 15l3 3-3 3" />,
  // Actions
  ajouter: <path d="M12 5v14M5 12h14" />,
  fermer: <path d="M6 6l12 12M18 6L6 18" />,
  valider: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  supprimer: <path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" />,
  modifier: <path d="M4 20h4L19 9l-4-4L4 16z" />,
  // « Plus d'actions » : trois points pleins (menu ⋯)
  options: (
    <g fill="currentColor" stroke="none">
      <circle cx="5.5" cy="12" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="18.5" cy="12" r="1.6" />
    </g>
  ),
  partager: <path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6" />,
  importer: <path d="M12 4v11M8 11l4 4 4-4M5 19h14" />,
  plus: (
    <>
      <circle cx="5" cy="12" r="1.2" fill="currentColor" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" />
      <circle cx="19" cy="12" r="1.2" fill="currentColor" />
    </>
  ),
  deplacer: (
    <>
      {[6, 12, 18].map((y) => (
        <g key={y}>
          <circle cx="9" cy={y} r="1" fill="currentColor" />
          <circle cx="15" cy={y} r="1" fill="currentColor" />
        </g>
      ))}
    </>
  ),
  // Navigation
  accueil: <path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" />,
  recherche: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M20 20l-4.2-4.2" />
    </>
  ),
  playlist: (
    <>
      <path d="M4 6h16M4 12h10M4 18h8M19.5 17.5V10" />
      <circle cx="17" cy="17.5" r="2.5" />
    </>
  ),
  disque: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  profil: (
    <>
      <circle cx="12" cy="8.5" r="4" />
      <path d="M4.5 20.5c.8-3.6 3.9-5.5 7.5-5.5s6.7 1.9 7.5 5.5" />
    </>
  ),
  abonnes: (
    <>
      <circle cx="9" cy="9" r="3.5" />
      <path d="M3 19c.6-3 3-4.5 6-4.5s5.4 1.5 6 4.5M16 6.5a3 3 0 0 1 0 5.5M18 14.5c1.7.6 2.7 2 3 4.5" />
    </>
  ),
  retour: <path d="M15 18l-6-6 6-6" />,
  droite: <path d="M9 6l6 6-6 6" />,
  bas: <path d="M6 9l6 6 6-6" />,
  haut: <path d="M6 15l6-6 6 6" />,
  externe: <path d="M14 5h5v5M19 5l-8 8M17 14v5H5V7h5" />,
  lien: <path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1" />,
  langue: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.5 2.5 2.5 14.5 0 17M12 3.5c-2.5 2.5-2.5 14.5 0 17" />
    </>
  ),
  // Listes et filtres
  filtre: <path d="M4 6h16M7 12h10M10 18h4" />,
  trier: <path d="M7 4v16M4 17l3 3 3-3M17 20V4M14 7l3-3 3 3" />,
  fichier: <path d="M7 3h7l5 5v13H7zM14 3v5h5" />,
  dossier: <path d="M3 7h6l2 2h10v10H3z" />,
  // États
  prive: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  // Thème clair / sombre
  soleil: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </>
  ),
  lune: <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />,
  alerte: <path d="M12 4l9 16H3zM12 10v4M12 17h.01" />,
  avis: <path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4 4v-4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" />,
  repere: (
    <>
      <path d="M12 21s-6-5.2-6-10a6 6 0 0 1 12 0c0 4.8-6 10-6 10z" />
      <circle cx="12" cy="11" r="2" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5M12 8h.01" />
    </>
  ),
  horsLigne: <path d="M3 3l18 18M8.5 8.5A5 5 0 0 0 12 17h3M6 6.5C4.2 7.8 3 9.8 3 12M17 17.5c2.4-1 4-3.2 4-5.5a6 6 0 0 0-9-5.2" />,
  etoile: <path d="M12 4l2.5 5.2 5.5.7-4 3.9 1 5.6-5-2.7-5 2.7 1-5.6-4-3.9 5.5-.7z" />,
  etoilePleine: <path d="M12 4l2.5 5.2 5.5.7-4 3.9 1 5.6-5-2.7-5 2.7 1-5.6-4-3.9 5.5-.7z" fill="currentColor" />,
}

// La liste des noms, pour le styleguide (qui les affiche toutes).
// eslint-disable-next-line react/only-export-components
export const NOMS_ICONES = Object.keys(TRAITS)

export default function Icone({ nom, taille = 20, className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width={taille}
      height={taille}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {TRAITS[nom]}
    </svg>
  )
}
