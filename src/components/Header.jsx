// =============================================================
// Header.jsx — En-tête du site : logo, barre de recherche,
// navigation, accès au compte et choix de la langue.
// =============================================================
import { Link, NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import BarreRecherche from './BarreRecherche.jsx'
import LanguageSwitcher from './LanguageSwitcher.jsx'
import Avatar from './Avatar.jsx'

// Liens du menu, visibles uniquement une fois connecté.
// Pour ajouter une page, ajoutez une ligne ici
// (et la clé de traduction correspondante dans les fichiers JSON).
const LIENS_MEMBRE = [
  { chemin: '/collection', cle: 'nav.collection' },
  { chemin: '/wantlist', cle: 'nav.wantlist' },
  { chemin: '/playlists', cle: 'nav.playlists' },
]

export default function Header() {
  const { t } = useTranslation()
  const { utilisateur } = useAuth()

  return (
    <header className="header">
      <Link to="/" className="header__logo">
        {/* Petit vinyle dessiné en CSS */}
        <span className="header__logo-disque" aria-hidden="true" />
        Data Music
      </Link>

      <BarreRecherche />

      <nav className="header__nav" aria-label={t('nav.principale')}>
        {utilisateur ? (
          <>
            {LIENS_MEMBRE.map((lien) => (
              // NavLink ajoute la classe "active" au lien de la page affichée
              <NavLink key={lien.chemin} to={lien.chemin} className="header__link">
                {t(lien.cle)}
              </NavLink>
            ))}
            {/* Bouton "Mon profil" avec la photo (ou l'initiale) de l'utilisateur */}
            <NavLink to="/profil" className="btn btn--petit header__profil">
              <Avatar utilisateur={utilisateur} taille="petite" />
              {t('nav.profil')}
            </NavLink>
          </>
        ) : (
          <NavLink to="/connexion" className="btn btn--petit">
            {t('nav.connexion')}
          </NavLink>
        )}

        <LanguageSwitcher />
      </nav>
    </header>
  )
}
