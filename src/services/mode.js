// =============================================================
// mode.js — D'où viennent les données ?
//
//   'demo' (par défaut) : tout est dans le navigateur, sans serveur.
//   'api'               : vrais comptes, sur le serveur (dossier server/).
//
// Le choix est fait quand on construit le site (variable VITE_MODE_DONNEES) :
//   npm run dev      → démo        npm run dev:api → API locale
//   image Docker     → API (voir le Dockerfile)
//
// Les pages n'ont pas à s'en soucier : elles appellent services/auth.js,
// services/listes.js… qui choisissent la bonne version.
// =============================================================
export const MODE_API = import.meta.env.VITE_MODE_DONNEES === 'api'
