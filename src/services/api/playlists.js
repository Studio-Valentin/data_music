// =============================================================
// api/playlists.js — Playlists, sur le serveur.
// Le paramètre userId est ignoré : le serveur sait qui est connecté, et
// vérifie lui-même qui a le droit de voir et de modifier.
// =============================================================
import { appel } from './client'

const chemin = (id, suite = '') => `/playlists/${encodeURIComponent(id)}${suite}`

// userId vide = visiteur : il n'a pas de playlists.
export const getMesPlaylists = async (userId) => (userId ? appel('GET', '/playlists') : [])

// null si elle n'existe pas, ou si on n'a pas le droit de la voir.
export async function getPlaylist(id) {
  try {
    return await appel('GET', chemin(id))
  } catch (e) {
    if (e.statut === 404) return null
    throw e
  }
}

// Playlists publiques du moment (accueil) : ouvert aux visiteurs.
export const getPlaylistsPubliques = (limite = 8) => appel('GET', `/playlists/publiques?limite=${limite}`)
// options.estPublique : choisi dans la fenêtre « Nouvelle playlist » ; absent (imports) = privée
export const creerPlaylist = (_userId, nom, morceaux = [], origine = 'creee', options = {}) => appel('POST', '/playlists', { nom, morceaux, origine, ...options })
export const renommerPlaylist = (_userId, id, nom) => appel('PATCH', chemin(id), { nom })
export const definirVisibilite = (_userId, id, estPublique) => appel('PATCH', chemin(id), { estPublique: Boolean(estPublique) })
export const definirDescription = (_userId, id, description) => appel('PATCH', chemin(id), { description: description || null })
export const definirSmart = (_userId, id, smart) => appel('PATCH', chemin(id), { smart: Boolean(smart) })
export const supprimerPlaylist = (_userId, id) => appel('DELETE', chemin(id))
export const ajouterMorceaux = (_userId, id, morceaux) => appel('POST', chemin(id, '/morceaux'), { morceaux })
export const retirerMorceau = (_userId, id, morceauId) => appel('DELETE', chemin(id, `/morceaux?morceau=${encodeURIComponent(morceauId)}`))
export const modifierBpm = (_userId, id, morceauId, { bpm, tonalite }) => appel('PATCH', chemin(id, `/morceaux?morceau=${encodeURIComponent(morceauId)}`), { bpm, tonalite })
export const deplacerMorceau = (_userId, id, de, vers) => appel('PUT', chemin(id, '/ordre'), { de, vers })
// Playlists collaboratives : inviter un abonné ou un profil public, retirer un
// collaborateur ou annuler son invitation, ou quitter (son propre username)
export const ajouterCollaborateur = (_userId, id, username) => appel('PUT', chemin(id, `/collaborateurs/${encodeURIComponent(username)}`))
export const retirerCollaborateur = async (_userId, id, username) => (await appel('DELETE', chemin(id, `/collaborateurs/${encodeURIComponent(username)}`))) ?? null
// Plusieurs invitations d'un coup (fenêtre « Inviter », bouton « Envoyer »).
// On continue après un échec : renvoie les usernames qui n'ont pas pu être invités.
export async function inviterCollaborateurs(_userId, id, usernames) {
  const echecs = []
  for (const username of usernames) {
    try {
      await appel('PUT', chemin(id, `/collaborateurs/${encodeURIComponent(username)}`))
    } catch {
      echecs.push(username)
    }
  }
  return { echecs }
}
// Côté invité : mes invitations en attente, accepter, refuser
export const getInvitations = () => appel('GET', '/invitations')
export const accepterInvitation = (_userId, id) => appel('PUT', `/invitations/${encodeURIComponent(id)}`)
export const refuserInvitation = (_userId, id) => appel('DELETE', `/invitations/${encodeURIComponent(id)}`)

// « Analyser la playlist » : vinyles (Discogs), BPM et tonalité (GetSongBPM).
// L'analyse tourne sur le serveur ; le site suit son avancement.
export const lancerAnalyse = (_userId, id) => appel('POST', chemin(id, '/analyse'))
export const suivreAnalyse = (_userId, id) => appel('GET', chemin(id, '/analyse'))
// choix : [{ morceauId, vinyle: true|false, bpm: true|false }] → { playlist, bilan }
export const appliquerAnalyse = (_userId, id, choix) => appel('POST', chemin(id, '/analyse/appliquer'), { choix })
