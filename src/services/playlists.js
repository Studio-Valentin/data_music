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
  definirSmart,
  definirDescription,
  supprimerPlaylist,
  ajouterMorceaux,
  retirerMorceau,
  modifierBpm,
  deplacerMorceau,
  ajouterCollaborateur,
  retirerCollaborateur,
  lancerAnalyse,
  suivreAnalyse,
  appliquerAnalyse,
} = MODE_API ? api : demo
