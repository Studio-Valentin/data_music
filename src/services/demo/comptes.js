// =============================================================
// demo/comptes.js — La "table" des comptes du mode démo.
// =============================================================
import { lire } from '../../utils/stockage'

export const CLE_COMPTES = 'comptes'

export function lireComptes() {
  return lire(CLE_COMPTES, [])
}

// Ce que tout le monde peut savoir d'un membre : username, photo, visibilité.
// (Jamais l'e-mail.) Renvoie null si le compte n'existe pas.
export function profilPublicDe(userId) {
  const compte = lireComptes().find((c) => c.id === userId)
  if (!compte) return null
  return { id: compte.id, username: compte.username, photo: compte.photo ?? null, estPublic: Boolean(compte.estPublic) }
}
