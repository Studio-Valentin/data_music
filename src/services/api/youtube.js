// =============================================================
// api/youtube.js — YouTube, par notre serveur (la clé reste chez lui).
// =============================================================
import { appel } from './client'

// Le serveur a-t-il une clé YouTube ? On le demande une fois.
let etat = null
export function etatYouTube() {
  etat ??= appel('GET', '/youtube/etat').catch(() => {
    etat = null // serveur injoignable : on redemandera la prochaine fois
    return { youtube: false }
  })
  return etat
}

// → { nom, morceaux, ignores } : rien n'est encore enregistré
export const lirePlaylistYouTube = (lien) => appel('POST', '/youtube/playlist', { lien })
