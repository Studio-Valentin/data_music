// =============================================================
// listes.js — Collection et wantlist.
// Choisit la version démo (navigateur) ou API (serveur) : voir mode.js.
// =============================================================
import * as demo from './demo/listes'
import * as api from './api/listes'
import { MODE_API } from './mode'

export const LISTES = ['collection', 'wantlist']

export const {
  getListes,
  ajouter,
  retirer,
  noter,
  deplacerVersCollection,
} = MODE_API ? api : demo
