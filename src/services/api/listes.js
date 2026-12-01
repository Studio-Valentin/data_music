// =============================================================
// api/listes.js — Collection et wantlist, sur le serveur.
// Le premier paramètre (userId) est ignoré : le serveur sait qui est connecté.
// =============================================================
import { appel } from './client'

const chemin = (liste, id) => `/listes/${liste}/${encodeURIComponent(id)}`

export const getListes = () => appel('GET', '/listes')
export const ajouter = (_userId, liste, id) => appel('PUT', chemin(liste, id))
export const retirer = (_userId, liste, id) => appel('DELETE', chemin(liste, id))
export const noter = (_userId, id, note) => appel('PATCH', chemin('collection', id), { note })
export const deplacerVersCollection = (_userId, id) => appel('POST', '/listes/achats', { disqueId: id })
