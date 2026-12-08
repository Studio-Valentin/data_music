// =============================================================
// social.js — Membres, abonnements et playlists suivies.
// Choisit la version démo (navigateur) ou API (serveur) : voir mode.js.
//
// Un "membre" vu de l'extérieur : { username, estPublic, photo, relation }
//   relation : 'moi' | 'accepte' (je suis abonné) | 'en_attente' (demande envoyée) | null
// =============================================================
import * as demo from './demo/social'
import * as api from './api/social'
import { MODE_API } from './mode'

export const {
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
  getPlaylistsSuivies,
  suivrePlaylist,
  nePlusSuivrePlaylist,
} = MODE_API ? api : demo
