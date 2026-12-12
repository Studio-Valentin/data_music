// =============================================================
// api/catalogue.js — Le catalogue de disques : Discogs, par notre serveur.
//
// Les disques, artistes et labels ont un identifiant DISCOGS numérique
// ('249504'). Le serveur les demande à Discogs (avec la clé de Moodio) et
// en garde une copie. Un autre identifiant (par exemple un reste de
// l'ancienne démo, 'daft-punk-homework') ne correspond à aucune fiche :
// il est ignoré.
//
// La page d'accueil (recherche vide) montre les disques des playlists
// publiques des membres (GET /catalogue/accueil).
// =============================================================
import { appel } from './client'

export const estDeDiscogs = (id) => /^\d+$/.test(String(id ?? ''))

// Le serveur a-t-il une clé Discogs ? Et GetSongBPM ? On le demande une fois
// (pour l'import Discogs et l'analyse des playlists).
let etat = null
function lireEtat() {
  etat ??= appel('GET', '/catalogue/etat')
    .then((r) => ({ discogs: Boolean(r?.discogs), bpm: Boolean(r?.bpm) }))
    .catch(() => {
      etat = null // serveur injoignable : on redemandera la prochaine fois
      return { discogs: false, bpm: false }
    })
  return etat
}
// Une fiche introuvable donne null (comme dans la démo), pas une erreur.
const ouNull = (promesse) =>
  promesse.catch((e) => {
    if (e.statut === 404) return null
    throw e
  })

// Les fiches complètes déjà lues pendant la visite (pour les vidéos du lecteur)
const fiches = new Map()

// Recherche vide : le catalogue de l'accueil. Sinon : la recherche Discogs.
export async function rechercherDisques(requete = '') {
  const q = requete.trim()
  if (!q) return appel('GET', '/catalogue/accueil')
  return appel('GET', `/catalogue/recherche?q=${encodeURIComponent(q)}`)
}

export async function suggestions(requete, max = 6) {
  const q = requete.trim()
  if (q.length < 2) return []
  return (await appel('GET', `/catalogue/suggestions?q=${encodeURIComponent(q)}`)).slice(0, max)
}

export async function getDisque(id) {
  if (!estDeDiscogs(id)) return null
  if (!fiches.has(id)) {
    const fiche = ouNull(appel('GET', `/catalogue/disques/${id}`))
    fiches.set(id, fiche)
    fiche.catch(() => fiches.delete(id)) // une erreur ne reste pas en mémoire
  }
  return fiches.get(id)
}

// Les résumés de plusieurs disques, dans l'ordre demandé.
export async function getDisques(ids) {
  const deDiscogs = [...new Set(ids.filter(estDeDiscogs))]
  // Par paquets de 200 : l'adresse reste courte
  const lus = await Promise.all(
    Array.from({ length: Math.ceil(deDiscogs.length / 200) }, (_, i) =>
      appel('GET', `/catalogue/resumes?ids=${deDiscogs.slice(i * 200, i * 200 + 200).join(',')}`),
    ),
  )
  const parId = new Map(lus.flat().map((d) => [d.id, d]))
  return ids.map((id) => parId.get(id)).filter(Boolean)
}

const entite = (type) => async (id) => (estDeDiscogs(id) ? ouNull(appel('GET', `/catalogue/${type}/${id}`)) : null)
const discographie = (type) => async (id) => (estDeDiscogs(id) ? ((await ouNull(appel('GET', `/catalogue/${type}/${id}/disques`))) ?? []) : [])

export const getArtiste = entite('artistes')
export const getDisquesArtiste = discographie('artistes')
export const getLabel = entite('labels')
export const getDisquesLabel = discographie('labels')

// ---------- Import d'une collection Discogs ----------
export const etatCatalogue = () => lireEtat()
export const lancerImportDiscogs = (utilisateur, listes) => appel('POST', '/discogs/import', { utilisateur, listes })
export const suivreImportDiscogs = () => appel('GET', '/discogs/import')
