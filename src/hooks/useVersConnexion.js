// =============================================================
// useVersConnexion.js — Envoyer un visiteur vers la connexion.
//
// Un visiteur peut tout consulter et tout écouter, mais les actions des
// membres (collection, wantlist, playlists…) demandent un compte. Au clic,
// on l'envoie vers /connexion en retenant la page actuelle (paramètre
// "retour") : une fois connecté, il revient exactement ici.
//
//   const versConnexion = useVersConnexion()
//   if (!estConnecte) return versConnexion()
// =============================================================
import { useLocation, useNavigate } from 'react-router-dom'

export default function useVersConnexion() {
  const navigate = useNavigate()
  const location = useLocation()
  return () => navigate(`/connexion?retour=${encodeURIComponent(location.pathname + location.search)}`)
}
