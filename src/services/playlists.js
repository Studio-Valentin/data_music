// =============================================================
// playlists.js — Playlists.
// Les données sont sur le serveur (dossier server/) : voir api/playlists.js.
// =============================================================

export {
  getMesPlaylists,
  getPlaylist,
  getPlaylistsPubliques,
  creerPlaylist,
  renommerPlaylist,
  definirVisibilite,
  definirSmart,
  definirDescription,
  supprimerPlaylist,
  ajouterMorceaux,
  retirerMorceau,
  modifierBpm,
  deplacerMorceau,
  ajouterCollaborateur,
  inviterCollaborateurs,
  retirerCollaborateur,
  getInvitations,
  accepterInvitation,
  refuserInvitation,
  lancerAnalyse,
  suivreAnalyse,
  appliquerAnalyse,
} from './api/playlists'
