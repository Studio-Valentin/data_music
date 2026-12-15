// =============================================================
// BarreOnglets.jsx — Barre de navigation en bas de l'écran, sur mobile,
// pour les membres connectés (le CSS la masque à partir de 768 px, où
// les liens sont dans l'en-tête).
//
// 5 onglets : Accueil, Recherche, Playlists, Collection, Profil.
//  - « Recherche » n'est pas une page : il ouvre le champ de l'en-tête
//    (événement OUVRIR_RECHERCHE) et y place le curseur.
//  - « Collection » reste allumé sur la Wantlist (on bascule de l'une à
//    l'autre en haut de la page).
// L'onglet de la page affichée porte aria-current="page" : les lecteurs
// d'écran l'annoncent, et le CSS s'en sert pour le style.
// Une pastille rouge sur « Profil » signale des notifications (demandes
// d'abonnement, invitations à collaborer) : voir NotificationsContext.
// =============================================================
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import { useNotifications } from '../context/NotificationsContext'
import Icone from './Icone.jsx'
import { estActif, OUVRIR_RECHERCHE } from '../utils/navigation'

const ONGLETS = [
  { chemin: '/', icone: 'accueil', cle: 'nav.accueil', actifSur: ['/'] },
  { icone: 'recherche', cle: 'nav.recherche' }, // pas de chemin : c'est un bouton
  { chemin: '/playlists', icone: 'playlist', cle: 'nav.playlists', actifSur: ['/playlists', '/playlist/'] },
  { chemin: '/collection', icone: 'disque', cle: 'nav.collection', actifSur: ['/collection', '/wantlist'] },
  { chemin: '/profil', icone: 'profil', cle: 'nav.profilCourt', actifSur: ['/profil'] },
]

export default function BarreOnglets() {
  const { t } = useTranslation()
  const { utilisateur } = useAuth()
  const { pathname } = useLocation()
  const { total } = useNotifications()

  if (!utilisateur) return null

  return (
    <nav className="barre-onglets" aria-label={t('nav.principale')}>
      {ONGLETS.map((o) => {
        const alerte = o.chemin === '/profil' && total > 0
        const contenu = (
          <>
            <span className="barre-onglets__icone">
              <Icone nom={o.icone} taille={22} />
              {alerte && <span className="pastille-alerte barre-onglets__pastille" aria-hidden="true" />}
            </span>
            <span className="barre-onglets__libelle">{t(o.cle)}</span>
            {/* Les lecteurs d'écran entendent « Profil, 2 notifications » */}
            {alerte && <span className="visuellement-cache">, {t('nav.notifications', { count: total })}</span>}
          </>
        )
        if (!o.chemin) {
          return (
            <button
              key={o.icone}
              type="button"
              className="barre-onglets__onglet"
              onClick={() => window.dispatchEvent(new Event(OUVRIR_RECHERCHE))}
            >
              {contenu}
            </button>
          )
        }
        return (
          <Link
            key={o.chemin}
            to={o.chemin}
            className="barre-onglets__onglet"
            aria-current={estActif(pathname, o.actifSur) ? 'page' : undefined}
          >
            {contenu}
          </Link>
        )
      })}
    </nav>
  )
}
