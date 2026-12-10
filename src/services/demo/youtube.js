// =============================================================
// demo/youtube.js — Import YouTube, MODE DÉMO.
//
// Sans serveur ni clé, impossible de lire une vraie playlist : tout lien de
// playlist bien formé donne un exemple tiré du catalogue de démo, pour
// montrer le parcours.
// La vraie version est dans api/youtube.js.
// =============================================================
import { attendre } from '../../utils/stockage'
import { morceauxDuDisque } from '../../utils/morceaux'
import { extraireIdPlaylist } from '../../utils/youtube'
import { getDisque } from './catalogue'

export const etatYouTube = async () => ({ youtube: true })

export async function lirePlaylistYouTube(lien) {
  await attendre(300)
  if (!extraireIdPlaylist(lien)) throw new Error('youtube.erreurs.lien')
  const disque = await getDisque('daft-punk-homework')
  return { nom: 'Exemple YouTube (démo)', morceaux: morceauxDuDisque(disque).slice(0, 4), ignores: 0 }
}
