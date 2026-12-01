// =============================================================
// RouteProtegee.jsx — "Videur" des pages réservées aux membres.
//
// Si personne n'est connecté, on redirige vers /connexion en
// mémorisant la page demandée (paramètre "retour"), pour y revenir
// automatiquement après la connexion.
//
// Deuxième contrôle : un nouveau membre qui n'a pas encore choisi
// son username est envoyé vers l'étape /bienvenue avant tout le reste.
// =============================================================
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import ServeurInjoignable from './ServeurInjoignable'

// Parent de plusieurs routes : <Outlet /> affiche la page enfant demandée.
export default function RouteProtegee() {
  const { estConnecte, doitChoisirUsername, injoignable } = useAuth()
  const location = useLocation()
  const retour = encodeURIComponent(location.pathname + location.search)

  // On ne sait pas si quelqu'un est connecté : on ne redirige pas.
  if (injoignable) return <ServeurInjoignable />
  if (!estConnecte) return <Navigate to={`/connexion?retour=${retour}`} replace />
  if (doitChoisirUsername) return <Navigate to={`/bienvenue?retour=${retour}`} replace />
  return <Outlet />
}
