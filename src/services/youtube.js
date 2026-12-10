// =============================================================
// youtube.js — Import d'une playlist YouTube.
// Choisit la version démo (navigateur) ou API (serveur) : voir mode.js.
// =============================================================
import * as demo from './demo/youtube'
import * as api from './api/youtube'
import { MODE_API } from './mode'

export const {
  etatYouTube,
  lirePlaylistYouTube,
} = MODE_API ? api : demo
