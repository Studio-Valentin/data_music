// =============================================================
// social.js — Membres, abonnements et playlists suivies.
// Les données sont sur le serveur (dossier server/) : voir api/social.js.
//
// Un "membre" vu de l'extérieur : { username, estPublic, photo, relation }
//   relation : 'moi' | 'accepte' (je suis abonné) | 'en_attente' (demande envoyée) | null
// =============================================================

export {
  chercherMembres,
  getProfilPublic,
  sAbonner,
  seDesabonner,
  getAbonnes,
  getAbonnements,
  getDemandes,
  accepterDemande,
  refuserDemande,
  retirerAbonne,
  getNotifications,
  getPlaylistsSuivies,
  suivrePlaylist,
  nePlusSuivrePlaylist,
} from './api/social'
