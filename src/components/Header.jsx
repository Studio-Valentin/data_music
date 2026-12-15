// =============================================================
// Header.jsx — En-tête du site : logo, recherche, navigation,
// accès au compte. (La langue est détectée : voir i18n/index.js.)
//
// Deux présentations, choisies par le CSS selon la largeur :
//  - bureau (≥ 768 px) : logo (lien vers l'accueil), champ de recherche,
//    liens Collection / Wantlist / Playlists, thème, avatar ;
//  - mobile : logo, loupe (déplie la recherche sous l'en-tête), thème, avatar.
//    Les liens passent dans la barre d'onglets du bas (BarreOnglets).
//
// La loupe mobile et l'onglet « Recherche » ouvrent le même champ :
// l'onglet envoie l'événement OUVRIR_RECHERCHE, écouté ici.
// =============================================================
import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import { useNotifications } from '../context/NotificationsContext'
import BarreRecherche from './BarreRecherche.jsx'
import Avatar from './Avatar.jsx'
import Icone from './Icone.jsx'
import Logo from './Logo.jsx'
import { estActif, OUVRIR_RECHERCHE } from '../utils/navigation'
import { basculerTheme, useTheme } from '../utils/theme'

// Liens du menu bureau, visibles une fois connecté.
// Pas de lien « Accueil » : le logo y mène déjà (convention du web).
// Pour ajouter une page : une ligne ici (et la clé de traduction dans les
// fichiers JSON). `actifSur` liste les débuts d'adresse qui allument le lien.
const LIENS_MEMBRE = [
  { chemin: '/collection', cle: 'nav.collection', actifSur: ['/collection'] },
  { chemin: '/wantlist', cle: 'nav.wantlist', actifSur: ['/wantlist'] },
  { chemin: '/playlists', cle: 'nav.playlists', actifSur: ['/playlists', '/playlist/'] },
]

export default function Header() {
  const { t } = useTranslation()
  const { utilisateur } = useAuth()
  const { pathname } = useLocation()
  const [rechercheOuverte, setRechercheOuverte] = useState(false)
  const zoneRecherche = useRef(null)
  const { theme } = useTheme()
  const { total } = useNotifications() // pastille rouge sur ma photo

  // Sur mobile, ouvre la recherche ET place le curseur dans le champ.
  // flushSync affiche le champ tout de suite (sinon React attendrait) :
  // le focus a lieu pendant le geste de l'utilisateur, condition pour
  // que l'iPhone ouvre son clavier.
  // (useCallback : la fonction reste la même d'un affichage à l'autre.)
  const ouvrirRecherche = useCallback(() => {
    flushSync(() => setRechercheOuverte(true))
    zoneRecherche.current?.querySelector('input')?.focus()
  }, [])

  // L'onglet « Recherche » de la barre du bas passe par un événement.
  useEffect(() => {
    window.addEventListener(OUVRIR_RECHERCHE, ouvrirRecherche)
    return () => window.removeEventListener(OUVRIR_RECHERCHE, ouvrirRecherche)
  }, [ouvrirRecherche])

  // En changeant de page, la recherche mobile se replie (sauf à l'accueil,
  // où elle reste visible : c'est la page de recherche).
  const [cheminPrecedent, setCheminPrecedent] = useState(pathname)
  if (pathname !== cheminPrecedent) {
    setCheminPrecedent(pathname)
    setRechercheOuverte(false)
  }
  const rechercheVisible = rechercheOuverte || pathname === '/'

  return (
    <>
      {/* Lien d'évitement : premier élément atteint avec Tab, il permet de
          sauter l'en-tête. Invisible tant qu'il n'a pas le focus. */}
      <a
        href="#contenu"
        className="lien-evitement"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('contenu')?.focus()
        }}
      >
        {t('nav.allerAuContenu')}
      </a>

      <header className="entete" data-recherche={rechercheVisible ? 'ouverte' : 'fermee'}>
        <div className="entete__interieur">
          <Link to="/" className="entete__logo" aria-label={t('nav.logo')}>
            <Logo hauteur={24} />
          </Link>

          <div ref={zoneRecherche} id="entete-recherche" className="entete__recherche">
            <BarreRecherche />
          </div>

          {utilisateur && (
            <nav className="entete__nav" aria-label={t('nav.principale')}>
              {LIENS_MEMBRE.map((lien) => (
                <Link
                  key={lien.chemin}
                  to={lien.chemin}
                  className="entete__lien"
                  aria-current={estActif(pathname, lien.actifSur) ? 'page' : undefined}
                >
                  {t(lien.cle)}
                </Link>
              ))}
            </nav>
          )}

          {/* Mobile : la loupe déplie le champ de recherche sous l'en-tête */}
          {pathname !== '/' && (
            <button
              type="button"
              className="btn btn--icone btn--tertiaire entete__loupe"
              aria-expanded={rechercheOuverte}
              aria-controls="entete-recherche"
              aria-label={t('recherche.label')}
              onClick={() => (rechercheOuverte ? setRechercheOuverte(false) : ouvrirRecherche())}
            >
              <Icone nom={rechercheOuverte ? 'fermer' : 'recherche'} />
            </button>
          )}

          {/* Thème : bascule rapide clair ↔ sombre. Bouton « enfoncé » quand le
              thème sombre est actif ; l'icône montre le thème affiché.
              (Le choix « Auto » reste dans le pied de page.) */}
          <button
            type="button"
            className="btn btn--icone btn--tertiaire entete__theme"
            aria-pressed={theme === 'sombre'}
            aria-label={t('theme.sombreBouton')}
            title={t(theme === 'sombre' ? 'theme.versClair' : 'theme.versSombre')}
            onClick={basculerTheme}
          >
            <Icone nom={theme === 'sombre' ? 'lune' : 'soleil'} />
          </button>

          {utilisateur ? (
            <Link
              to="/profil"
              className="entete__compte"
              aria-label={total > 0 ? `${t('nav.profil')}, ${t('nav.notifications', { count: total })}` : t('nav.profil')}
              aria-current={pathname === '/profil' ? 'page' : undefined}
            >
              <Avatar utilisateur={utilisateur} taille="petite" />
              {total > 0 && <span className="pastille-alerte entete__pastille" aria-hidden="true" />}
            </Link>
          ) : (
            <div className="entete__visiteur">
              <Link to="/connexion" className="btn btn--tertiaire btn--petit">
                {t('nav.connexion')}
              </Link>
              <Link to="/connexion?mode=inscription" className="btn btn--plein btn--petit entete__inscription">
                {t('nav.inscription')}
              </Link>
            </div>
          )}
        </div>
      </header>
    </>
  )
}
