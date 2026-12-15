// =============================================================
// api/social.js — Le volet social, sur le serveur (server/src/routes/social.js).
// Le serveur vérifie lui-même qui a le droit de voir quoi.
// =============================================================
import { appel } from './client'

const membre = (username) => '/membres/' + encodeURIComponent(username)
const demande = (username) => '/abonnements/demandes/' + encodeURIComponent(username)

export const chercherMembres = (q) => appel('GET', '/membres?q=' + encodeURIComponent(q))

// null si ce membre n'existe pas
export async function getProfilPublic(username) {
  try {
    return await appel('GET', membre(username))
  } catch (e) {
    if (e.statut === 404) return null
    throw e
  }
}

export const sAbonner = (username) => appel('PUT', membre(username) + '/abonnement')
export const seDesabonner = (username) => appel('DELETE', membre(username) + '/abonnement')
export const getAbonnes = (username) => appel('GET', membre(username) + '/abonnes')
export const getAbonnements = (username) => appel('GET', membre(username) + '/abonnements')

export const getDemandes = () => appel('GET', '/abonnements/demandes')
export const accepterDemande = (username) => appel('PUT', demande(username))
export const refuserDemande = (username) => appel('DELETE', demande(username))
export const retirerAbonne = (username) => appel('DELETE', '/abonnes/' + encodeURIComponent(username))

// Notifications (dans l'application seulement) : { demandes, invitations, total }
export const getNotifications = () => appel('GET', '/notifications')

export const getPlaylistsSuivies = () => appel('GET', '/playlists/suivies')
export const suivrePlaylist = (id) => appel('PUT', `/playlists/${encodeURIComponent(id)}/suivi`)
export const nePlusSuivrePlaylist = (id) => appel('DELETE', `/playlists/${encodeURIComponent(id)}/suivi`)
