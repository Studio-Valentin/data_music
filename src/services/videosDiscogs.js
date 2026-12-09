// =============================================================
// videosDiscogs.js — Vidéos associées à un disque (comme dans Discogs).
// Utilisé par la démo ET par l'API : la fiche du disque vient du catalogue
// (démo, ou Discogs par notre serveur), avec sa liste de vidéos YouTube.
// =============================================================
import { mots } from '../utils/texte'
import { extraireIdVideo } from '../utils/youtube'
import { getDisque } from './catalogue'

// Parmi les vidéos que Discogs associe au disque, on cherche
// celle dont le titre contient le titre du morceau (mots entiers).
// "Inner City Blues (Make Me Wanna Holler)" → on cherche "inner city blues".
export async function chercherDansDiscogs(morceau) {
  if (!morceau.disqueId) return null
  const disque = await getDisque(morceau.disqueId).catch(() => null) // Discogs injoignable : pas de vidéo, pas d'erreur
  if (!disque?.videos?.length) return null
  const titre = mots(morceau.titre.replace(/\s*\(.*\)\s*/g, ' '))
  if (titre.trim().length < 2) return null
  const video = disque.videos.find((v) => mots(v.title).includes(titre))
  return video ? extraireIdVideo(video.uri) : null
}
