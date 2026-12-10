// =============================================================
// youtube.js — Outils pour le lecteur YouTube intégré.
//
// 1. extraireIdVideo : retrouve l'identifiant d'une vidéo (11 caractères)
//    dans n'importe quel lien YouTube collé par l'utilisateur.
// 2. chargerApiYouTube : charge (une seule fois) le script officiel
//    "IFrame Player API", qui permet de piloter le lecteur en JavaScript
//    (lecture, pause, volume, position…).
// =============================================================

// Exemples acceptés :
//   https://www.youtube.com/watch?v=FGBhQbmPwH8
//   https://youtu.be/FGBhQbmPwH8?t=30
//   https://www.youtube.com/shorts/FGBhQbmPwH8
//   https://music.youtube.com/watch?v=FGBhQbmPwH8&list=…
//   FGBhQbmPwH8   (l'identifiant seul)
export function extraireIdVideo(texte) {
  const valeur = texte.trim()
  if (/^[\w-]{11}$/.test(valeur)) return valeur
  const motif = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/
  return motif.exec(valeur)?.[1] ?? null
}

// La promesse est gardée en mémoire : le script n'est chargé qu'une fois,
// même si plusieurs composants le demandent en même temps.
let promesseApi = null

// L'identifiant d'une playlist, dans un lien YouTube (le serveur a la même règle).
export function extraireIdPlaylist(lien) {
  const trouve = /^https?:\/\/(?:(?:www|m|music)\.)?(?:youtube\.com|youtu\.be)\/[^\s]*[?&]list=([\w-]{10,64})(?![\w-])/.exec(String(lien ?? '').trim())
  return trouve ? trouve[1] : null
}

export function chargerApiYouTube() {
  promesseApi ??= new Promise((resoudre, rejeter) => {
    if (window.YT?.Player) return resoudre(window.YT)
    // YouTube appelle cette fonction globale quand son script est prêt.
    const precedent = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      precedent?.()
      resoudre(window.YT)
    }
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.async = true
    script.onerror = () => {
      promesseApi = null // on pourra réessayer plus tard
      rejeter(new Error('lecteur.erreurs.chargement'))
    }
    document.head.appendChild(script)
  })
  return promesseApi
}
