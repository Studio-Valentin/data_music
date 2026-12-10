// =============================================================
// api/catalogue.js — Le catalogue, en mode API : Discogs, par notre serveur.
//
// Deux sortes de disques cohabitent :
//   - les disques DISCOGS : identifiant numérique ('249504'). Le serveur
//     les demande à Discogs (avec la clé de Moodio) et en garde une copie ;
//   - les disques de la DÉMO : identifiant en mots ('daft-punk-homework').
//     Ils restent lisibles, pour que les listes et playlists créées avant
//     l'arrivée de Discogs continuent de marcher.
// Les artistes et les labels suivent la même règle.
//
// Si le serveur n'a pas de clé Discogs, la recherche se fait dans la démo.
// La page d'accueil (recherche vide) montre la sélection de démo.
// =============================================================
import * as demo from '../demo/catalogue'
import { appel } from './client'

export const estDeDiscogs = (id) => /^\d+$/.test(String(id ?? ''))

// Le serveur a-t-il une clé Discogs ? Et GetSongBPM ? On le demande une fois.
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
const discogsActif = async () => (await lireEtat()).discogs

// Une fiche introuvable donne null (comme dans la démo), pas une erreur.
const ouNull = (promesse) =>
  promesse.catch((e) => {
    if (e.statut === 404) return null
    throw e
  })

// Les fiches complètes déjà lues pendant la visite (pour les vidéos du lecteur)
const fiches = new Map()

export async function rechercherDisques(requete = '') {
  const q = requete.trim()
  if (!q || !(await discogsActif())) return demo.rechercherDisques(q)
  return appel('GET', `/catalogue/recherche?q=${encodeURIComponent(q)}`)
}

export async function suggestions(requete, max = 6) {
  if (!(await discogsActif())) return demo.suggestions(requete, max)
  const q = requete.trim()
  if (q.length < 2) return []
  return (await appel('GET', `/catalogue/suggestions?q=${encodeURIComponent(q)}`)).slice(0, max)
}

export async function getDisque(id) {
  if (!estDeDiscogs(id)) return demo.getDisque(id)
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
  const lus = await Promise.all([
    demo.getDisques(ids.filter((id) => !estDeDiscogs(id))),
    // Par paquets de 200 : l'adresse reste courte
    ...Array.from({ length: Math.ceil(deDiscogs.length / 200) }, (_, i) =>
      appel('GET', `/catalogue/resumes?ids=${deDiscogs.slice(i * 200, i * 200 + 200).join(',')}`),
    ),
  ])
  const parId = new Map(lus.flat().map((d) => [d.id, d]))
  return ids.map((id) => parId.get(id)).filter(Boolean)
}

const entite = (type) => (id) => (estDeDiscogs(id) ? ouNull(appel('GET', `/catalogue/${type}/${id}`)) : demo[type === 'artistes' ? 'getArtiste' : 'getLabel'](id))
const discographie = (type) => async (id) =>
  estDeDiscogs(id) ? ((await ouNull(appel('GET', `/catalogue/${type}/${id}/disques`))) ?? []) : demo[type === 'artistes' ? 'getDisquesArtiste' : 'getDisquesLabel'](id)

export const getArtiste = entite('artistes')
export const getDisquesArtiste = discographie('artistes')
export const getLabel = entite('labels')
export const getDisquesLabel = discographie('labels')

// ---------- Import d'une collection Discogs ----------
export const etatCatalogue = () => lireEtat()
export const lancerImportDiscogs = (utilisateur, listes) => appel('POST', '/discogs/import', { utilisateur, listes })
export const suivreImportDiscogs = () => appel('GET', '/discogs/import')
