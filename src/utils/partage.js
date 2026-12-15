// =============================================================
// partage.js — Partager un lien.
//
// 1. Sur mobile (si disponible) : la fenêtre de partage native du téléphone
//    (Messages, WhatsApp, mail…) grâce à la Web Share API.
// 2. Sinon : copie du lien dans le presse-papiers.
// 3. En dernier recours : ancienne méthode de copie (execCommand), utile
//    quand le site est ouvert en http sur l'adresse "Network" : les deux
//    premières méthodes n'existent que sur une page "sûre" (https ou localhost).
//
// Renvoie 'partage' | 'copie' | 'annule' | 'echec'.
// =============================================================
import { signalerErreur, signalerSucces } from './signaler'

function copieDeSecours(texte) {
  const zone = document.createElement('textarea')
  zone.value = texte
  zone.setAttribute('readonly', '')
  zone.style.position = 'fixed'
  zone.style.opacity = '0'
  document.body.appendChild(zone)
  zone.select()
  let reussi = false
  try {
    reussi = document.execCommand('copy')
  } catch {
    reussi = false
  }
  document.body.removeChild(zone)
  return reussi
}

export async function partagerLien({ url, titre }) {
  // Partage natif : seulement sur les appareils tactiles (sur ordinateur,
  // copier le lien est plus attendu qu'une fenêtre système).
  const tactile = window.matchMedia('(pointer: coarse)').matches
  if (tactile && navigator.share) {
    try {
      await navigator.share({ url, title: titre })
      return 'partage'
    } catch (e) {
      if (e.name === 'AbortError') return 'annule' // l'utilisateur a fermé la fenêtre
    }
  }
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(url)
      return 'copie'
    } catch {
      // on tente la méthode de secours
    }
  }
  return copieDeSecours(url) ? 'copie' : 'echec'
}

// -------------------------------------------------------------
// Partager un MORCEAU : le lien le plus utile qu'on puisse donner.
//   1. il vient d'un disque → la fiche du disque, avec le morceau signalé
//      (/disque/123?morceau=B2 : sa ligne est mise en avant à l'arrivée) ;
//   2. sinon, il est dans une playlist → la playlist, morceau signalé ;
//   3. sinon, s'il a une vidéo → la vidéo YouTube.
// Renvoie null s'il n'y a rien à partager.
// -------------------------------------------------------------
export function lienMorceau(morceau, playlistId = morceau.playlistId) {
  const origine = window.location.origin
  if (morceau.disqueId) {
    const suite = morceau.position ? `?morceau=${encodeURIComponent(morceau.position)}` : ''
    return `${origine}/disque/${morceau.disqueId}${suite}`
  }
  if (playlistId) return `${origine}/playlist/${playlistId}?morceau=${encodeURIComponent(morceau.id)}`
  if (morceau.videoId) return `https://www.youtube.com/watch?v=${encodeURIComponent(morceau.videoId)}`
  return null
}

// Partage (ou copie) le lien d'un morceau et dit ce qui s'est passé.
export async function partagerMorceau(morceau, playlistId) {
  const url = lienMorceau(morceau, playlistId)
  if (!url) return
  const resultat = await partagerLien({ url, titre: `${morceau.titre} · ${morceau.artiste}` })
  if (resultat === 'copie') signalerSucces('profil.partage.copie')
  if (resultat === 'echec') signalerErreur('profil.partage.echec')
}
