// =============================================================
// demo/ecoute.js — Trouver la vidéo YouTube d'un morceau, MODE DÉMO.
//
// Le lecteur a besoin de l'identifiant d'une vidéo YouTube. On le cherche
// AU MOMENT DU CLIC sur ▶ (jamais à l'avance), du moins coûteux au plus
// coûteux (voir la section 5.3 du document de concept) :
//
//   1. Notre cache       → déjà trouvée pour ce morceau          (0 unité)
//   2. Import YouTube    → la vidéo est fournie avec le morceau   (0 unité)
//   3. Vidéos Discogs    → liens ajoutés par la communauté        (0 unité)
//   4. Recherche YouTube → en dernier recours                    (100 unités)
//
// Toute vidéo trouvée est mise en cache : un morceau n'est cherché qu'une fois.
// Si rien n'est trouvé, l'utilisateur peut proposer un lien (proposerVideo).
//
// La vraie version est dans api/ecoute.js.
// =============================================================
import { lire, ecrire, attendre } from '../../utils/stockage'
import { extraireIdVideo } from '../../utils/youtube'
import { chercherDansDiscogs } from '../videosDiscogs'

const CLE_CACHE = 'videos' // { [morceauId]: { videoId, source } }

function lireCache() {
  return lire(CLE_CACHE, {})
}
function memoriser(morceauId, videoId, source) {
  ecrire(CLE_CACHE, { ...lireCache(), [morceauId]: { videoId, source } })
  return { videoId, source }
}

// Étape 4 : recherche YouTube. Désactivée en démo (pas de serveur ni de clé).
// En production : appel à une fonction serveur → search.list?q="artiste titre".
async function rechercherSurYouTube() {
  return null
}

// Renvoie { videoId, source } ou null si aucune vidéo n'a été trouvée.
// source : 'cache' | 'import' | 'discogs' | 'recherche' | 'utilisateur'
export async function trouverVideo(morceau) {
  await attendre(150)
  const enCache = lireCache()[morceau.id]
  if (enCache) return { ...enCache, depuisCache: true }
  if (morceau.videoId) return memoriser(morceau.id, morceau.videoId, 'import')
  const discogs = await chercherDansDiscogs(morceau)
  if (discogs) return memoriser(morceau.id, discogs, 'discogs')
  const recherche = await rechercherSurYouTube(morceau)
  if (recherche) return memoriser(morceau.id, recherche, 'recherche')
  return null
}

// "Proposer une vidéo" : l'utilisateur colle un lien YouTube.
export async function proposerVideo(morceau, lien) {
  await attendre(100)
  const videoId = extraireIdVideo(lien)
  if (!videoId) throw new Error('lecteur.erreurs.lienInvalide')
  return memoriser(morceau.id, videoId, 'utilisateur')
}

// La vidéo ne marche plus (supprimée, bloquée dans le pays, intégration
// interdite…) : on l'oublie, pour pouvoir en chercher ou proposer une autre.
export function oublierVideo(morceauId) {
  const cache = lireCache()
  delete cache[morceauId]
  ecrire(CLE_CACHE, cache)
}
