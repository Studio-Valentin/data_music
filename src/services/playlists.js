// =============================================================
// playlists.js — Playlists.
// Choisit la version démo (navigateur) ou API (serveur) : voir mode.js.
// =============================================================
import * as demo from './demo/playlists'
import * as api from './api/playlists'
import { MODE_API } from './mode'

export const {
  getMesPlaylists,
  getPlaylist,
  creerPlaylist,
  renommerPlaylist,
  definirVisibilite,
  supprimerPlaylist,
  ajouterMorceaux,
  retirerMorceau,
  modifierBpm,
  deplacerMorceau,
} = MODE_API ? api : demo
