// =============================================================
// ecoute.js — Trouver la vidéo YouTube d'un morceau.
// Choisit la version démo (navigateur) ou API (serveur) : voir mode.js.
// =============================================================
import * as demo from './demo/ecoute'
import * as api from './api/ecoute'
import { MODE_API } from './mode'

export const {
  trouverVideo,
  proposerVideo,
  oublierVideo,
} = MODE_API ? api : demo
