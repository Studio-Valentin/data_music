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

// "collaborateur" = true si l'auteur a invité le lecteur à modifier les
// morceaux de cette playlist (playlist collaborative). Pour VOIR la playlist,
// une invitation en attente suffit : l'invité regarde ce qu'on lui propose
// avant d'accepter. Pour MODIFIER les morceaux, l'invitation doit être acceptée
// (les routes ne passent alors que les collaborateurs acceptés).

// Une playlist se voit si c'est la mienne, si j'y collabore (ou y suis
// invité), ou si elle est publique ET que je peux voir le profil de son auteur.
export function peutVoirPlaylist(playlist, auteur, lecteurId, abonne = false, collaborateur = false) {
  if (playlist.proprietaire_id === lecteurId) return true
  if (collaborateur && lecteurId != null) return true // même privée
  return Boolean(playlist.est_publique) && Boolean(auteur) && peutVoirProfil(auteur, lecteurId, abonne)
}

// Le nom, la visibilité, l'option smart, la suppression et la liste des
// collaborateurs : le propriétaire seulement.
export function peutModifierPlaylist(playlist, lecteurId) {
  return lecteurId != null && playlist.proprietaire_id === lecteurId
}

// Les MORCEAUX (ajouter, retirer, réordonner, corriger le BPM) : le
// propriétaire et ses collaborateurs qui ont ACCEPTÉ l'invitation.
export function peutModifierMorceaux(playlist, lecteurId, collaborateur = false) {
  return peutModifierPlaylist(playlist, lecteurId) || (lecteurId != null && collaborateur)
}

// On peut inviter l'un de ses abonnés ACCEPTÉS, ou un membre au profil
// PUBLIC (on le trouve déjà par la recherche). Pas un profil privé qui ne me
// suit pas : ce serait une façon de contourner sa demande d'abonnement.
// Dans tous les cas l'invité doit accepter, et peut quitter à tout moment.
export const peutInviterCollaborateur = (proprietaireId, invite, estAbonneAccepte) =>
  invite.id !== proprietaireId && (estAbonneAccepte || Boolean(invite.est_public))

// Un abonnement est accepté d'office si le profil suivi est public ;
// sinon, il attend l'accord de son propriétaire.
export const statutInitial = (suivi) => (suivi.est_public ? 'accepte' : 'en_attente')
