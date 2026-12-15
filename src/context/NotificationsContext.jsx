// =============================================================
// NotificationsContext.jsx — Ce qui attend MA réponse, pour tout le site.
//
// Deux sortes de notifications, dans l'application seulement (aucun e-mail) :
//   - demandes : des membres demandent à me suivre (mon profil est privé) ;
//   - invitations : on m'invite à collaborer à une playlist.
// Le serveur les compte (GET /notifications) ; la pastille rouge de l'onglet
// « Profil » (mobile) et de ma photo dans l'en-tête (bureau) s'en sert, et la
// page Profil affiche le détail.
//
// Quand recompter ? À la connexion, à chaque changement de page, quand on
// revient sur l'onglet du navigateur, et toutes les 2 minutes s'il est
// visible. Les pages qui répondent à une notification appellent recharger().
// Une erreur réseau est silencieuse : la pastille attend le prochain essai.
// =============================================================
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { getNotifications } from '../services/social'

const AUCUNE = { demandes: 0, invitations: 0, total: 0 }
const INTERVALLE = 2 * 60 * 1000

const NotificationsContext = createContext({ ...AUCUNE, recharger: () => {} })

export function NotificationsProvider({ children }) {
  const { utilisateur } = useAuth()
  const userId = utilisateur?.id
  const { pathname } = useLocation()
  // "pour" = à qui sont ces compteurs (on ignore ceux d'un compte précédent)
  const [compteurs, setCompteurs] = useState({ pour: null, ...AUCUNE })

  // Demande les compteurs ; "encoreUtile" permet d'ignorer une réponse arrivée
  // trop tard (déconnexion entre-temps, page quittée…).
  const lire = useCallback(
    (encoreUtile = () => true) =>
      getNotifications()
        .then((n) => encoreUtile() && setCompteurs({ pour: userId, demandes: n.demandes, invitations: n.invitations, total: n.total }))
        .catch(() => {}), // silencieux (voir en-tête)
    [userId],
  )
  const recharger = useCallback(() => (userId ? lire() : Promise.resolve()), [userId, lire])

  // À la connexion et à chaque changement de page
  useEffect(() => {
    if (!userId) return
    let actif = true
    lire(() => actif)
    return () => {
      actif = false
    }
  }, [userId, lire, pathname])

  // Retour sur l'onglet, et un recompte régulier tant qu'il est visible
  useEffect(() => {
    if (!userId) return
    const siVisible = () => document.visibilityState === 'visible' && recharger()
    document.addEventListener('visibilitychange', siVisible)
    const minuteur = setInterval(siVisible, INTERVALLE)
    return () => {
      document.removeEventListener('visibilitychange', siVisible)
      clearInterval(minuteur)
    }
  }, [userId, recharger])

  const valeur = userId && compteurs.pour === userId ? compteurs : AUCUNE
  return <NotificationsContext.Provider value={{ ...valeur, recharger }}>{children}</NotificationsContext.Provider>
}

// eslint-disable-next-line react/only-export-components
export function useNotifications() {
  return useContext(NotificationsContext)
}
