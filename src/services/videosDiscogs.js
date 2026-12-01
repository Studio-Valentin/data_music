// =============================================================
// videosDiscogs.js — Vidéos associées à un disque (comme dans Discogs).
// Utilisé par la démo ET par l'API, tant que le catalogue est celui de la démo.
// =============================================================
import { mots } from '../utils/texte'
import { extraireIdVideo } from '../utils/youtube'
import catalogue from '../data/demo/releases.json'

// Parmi les vidéos que Discogs associe au disque, on cherche
// celle dont le titre contient le titre du morceau (mots entiers).
// "Inner City Blues (Make Me Wanna Holler)" → on cherche "inner city blues".
export function chercherDansDiscogs(morceau) {
  const disque = catalogue.find((d) => d.id === morceau.disqueId)
  if (!disque?.videos?.length) return null
  const titre = mots(morceau.titre.replace(/\s*\(.*\)\s*/g, ' '))
  if (titre.trim().length < 2) return null
  const video = disque.videos.find((v) => mots(v.title).includes(titre))
  return video ? extraireIdVideo(video.uri) : null
}
