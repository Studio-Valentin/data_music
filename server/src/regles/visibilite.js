// =============================================================
// visibilite.js — Qui a le droit de voir quoi ?
//
// ⚠️ TOUTES les règles public / privé sont ici, et nulle part ailleurs.
// MySQL n'a pas de règles d'accès par ligne : c'est l'API qui protège.
// Chaque cas est testé dans tests/visibilite.test.js.
//
// "lecteurId" = l'identifiant du membre connecté, ou null pour un visiteur.
// =============================================================

// Une photo se voit si c'est la mienne, ou si le profil est public.
export function peutVoirProfil(membre, lecteurId) {
  return membre.id === lecteurId || Boolean(membre.est_public)
}

// Une playlist se voit si c'est la mienne, ou si la playlist ET le profil
// de son auteur sont publics.
export function peutVoirPlaylist(playlist, auteur, lecteurId) {
  if (playlist.proprietaire_id === lecteurId) return true
  return Boolean(playlist.est_publique) && Boolean(auteur?.est_public)
}

// Seul le propriétaire modifie.
export function peutModifierPlaylist(playlist, lecteurId) {
  return lecteurId != null && playlist.proprietaire_id === lecteurId
}
