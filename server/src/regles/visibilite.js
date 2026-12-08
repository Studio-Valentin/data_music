// =============================================================
// visibilite.js — Qui a le droit de voir quoi ?
//
// ⚠️ TOUTES les règles public / privé sont ici, et nulle part ailleurs.
// MySQL n'a pas de règles d'accès par ligne : c'est l'API qui protège.
// Chaque cas est testé dans tests/visibilite.test.js et tests/social.test.js.
//
// "lecteurId" = l'identifiant du membre connecté, ou null pour un visiteur.
// "abonne"    = true si le lecteur est un abonné ACCEPTÉ du membre.
// =============================================================

// Le contenu d'un profil (photo, playlists publiques, collection, wantlist) se
// voit si c'est le mien, si le profil est public, ou si je suis un abonné accepté.
export function peutVoirProfil(membre, lecteurId, abonne = false) {
  return membre.id === lecteurId || Boolean(membre.est_public) || abonne
}

// Une playlist se voit si c'est la mienne, ou si elle est publique ET que je
// peux voir le profil de son auteur.
export function peutVoirPlaylist(playlist, auteur, lecteurId, abonne = false) {
  if (playlist.proprietaire_id === lecteurId) return true
  return Boolean(playlist.est_publique) && Boolean(auteur) && peutVoirProfil(auteur, lecteurId, abonne)
}

// Seul le propriétaire modifie.
export function peutModifierPlaylist(playlist, lecteurId) {
  return lecteurId != null && playlist.proprietaire_id === lecteurId
}

// Un abonnement est accepté d'office si le profil suivi est public ;
// sinon, il attend l'accord de son propriétaire.
export const statutInitial = (suivi) => (suivi.est_public ? 'accepte' : 'en_attente')
