// =============================================================
// Header.jsx — En-tête du site : logo, menu de navigation
// et sélecteur de langue.
// =============================================================
import { NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import LanguageSwitcher from './LanguageSwitcher.jsx'

// Liste des liens du menu. Pour ajouter une page, ajoutez une ligne ici
// (et la clé de traduction correspondante dans les fichiers JSON).
const LIENS = [
  { chemin: '/profil', cle: 'nav.profil' },
  { chemin: '/match', cle: 'nav.match' },
  { chemin: '/formulaire', cle: 'nav.formulaire' },
]

export default function Header() {
  // t() renvoie le texte traduit correspondant à une clé
  const { t } = useTranslation()

  return (
    <header className="header">
      <span className="header__logo">Data Music</span>

      <nav className="header__nav">
        {LIENS.map((lien) => (
          // NavLink ajoute automatiquement la classe "active"
          // au lien de la page affichée (utile pour le styler en CSS).
          <NavLink key={lien.chemin} to={lien.chemin} className="header__link">
            {t(lien.cle)}
          </NavLink>
        ))}
      </nav>

      <LanguageSwitcher />
    </header>
  )
}
