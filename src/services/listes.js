// =============================================================
// listes.js — Collection et wantlist.
// Les données sont sur le serveur (dossier server/) : voir api/listes.js.
// =============================================================

export const LISTES = ['collection', 'wantlist']

export {
  getListes,
  ajouter,
  retirer,
  noter,
  deplacerVersCollection,
} from './api/listes'
