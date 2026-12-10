// =============================================================
// api/ecoute.js — Trouver la vidéo YouTube d'un morceau, avec le serveur.
//
//   1. La vidéo que J'AI proposée pour ce morceau (gardée sur mon compte)
//   2. La vidéo fournie par un import
//   3. Les vidéos du disque (Discogs)
//   4. En dernier recours, une recherche sur YouTube (membres ; quota limité)
//
// Une proposition ne change que ce que son auteur écoute.
// =============================================================
import { extraireIdVideo } from '../../utils/youtube'
import { chercherDansDiscogs } from '../videosDiscogs'
import { appel, estConnecte } from './client'
import { etatYouTube } from './youtube'

const chemin = (morceauId) => `/videos?morceau=${encodeURIComponent(morceauId)}`

// recherche = false : sans l'étape 4 (quand le lecteur saute des morceaux
// sans vidéo, pour ne pas gaspiller le quota).
export async function trouverVideo(morceau, { recherche = true } = {}) {
  if (estConnecte()) {
    // Serveur injoignable ? On écoute quand même la vidéo du disque.
    const mienne = await appel('GET', chemin(morceau.id)).catch(() => null)
    if (mienne?.videoId) return { videoId: mienne.videoId, source: 'utilisateur' }
  }
  if (morceau.videoId) return { videoId: morceau.videoId, source: 'import' }
  const discogs = await chercherDansDiscogs(morceau)
  if (discogs) return { videoId: discogs, source: 'discogs' }
  if (!recherche || !estConnecte() || !(await etatYouTube()).youtube) return null
  const parametres = new URLSearchParams({ artiste: morceau.artiste ?? '', titre: morceau.titre })
  const trouve = await appel('GET', `/youtube/recherche?${parametres}`).catch(() => null)
  if (trouve?.videoId) return { videoId: trouve.videoId, source: 'recherche' }
  return trouve?.limite ? { videoId: null, limite: true } : null
}

export async function proposerVideo(morceau, lien) {
  if (!estConnecte()) throw new Error('lecteur.erreurs.connexion')
  const videoId = extraireIdVideo(lien)
  if (!videoId) throw new Error('lecteur.erreurs.lienInvalide')
  await appel('PUT', chemin(morceau.id), { videoId })
}

// La vidéo ne marche plus : si c'est moi qui l'avais proposée, on l'oublie.
export function oublierVideo(morceauId) {
  if (estConnecte()) appel('DELETE', chemin(morceauId)).catch(() => {})
}
