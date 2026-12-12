// =============================================================
// catalogue.js — Le catalogue de disques, artistes et labels (Discogs,
// par notre serveur : voir api/catalogue.js), et l'import d'une
// collection Discogs. Les pages ne savent pas d'où viennent les disques.
// =============================================================
export {
  rechercherDisques,
  suggestions,
  getDisque,
  getDisques,
  getArtiste,
  getDisquesArtiste,
  getLabel,
  getDisquesLabel,
  etatCatalogue,
  lancerImportDiscogs,
  suivreImportDiscogs,
} from './api/catalogue'
