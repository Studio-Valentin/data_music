// =============================================================
// catalogue.js — Le catalogue de disques, artistes et labels.
// Choisit la version démo (fichiers JSON) ou API (Discogs, par notre
// serveur) : voir mode.js. Les pages ne savent pas d'où viennent les disques.
// =============================================================
import * as demo from './demo/catalogue'
import * as api from './api/catalogue'
import { MODE_API } from './mode'

const source = MODE_API ? api : demo

export const { rechercherDisques, suggestions, getDisque, getDisques, getArtiste, getDisquesArtiste, getLabel, getDisquesLabel } = source

// Import Discogs : seulement avec le serveur (la clé Discogs y est gardée).
const sansServeur = () => Promise.reject(new Error('discogs.erreurs.demo'))
export const etatCatalogue = MODE_API ? api.etatCatalogue : async () => ({ discogs: false, bpm: false })
export const lancerImportDiscogs = MODE_API ? api.lancerImportDiscogs : sansServeur
export const suivreImportDiscogs = MODE_API ? api.suivreImportDiscogs : sansServeur
