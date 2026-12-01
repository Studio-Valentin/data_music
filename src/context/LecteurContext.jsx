// =============================================================
// LecteurContext.jsx — Le lecteur audio, partagé par tout le site.
//
// Il est placé AU-DESSUS des pages : la musique continue quand on
// navigue d'une page à l'autre. N'importe quel composant peut :
//   const lecteur = useLecteur()
//   lecteur.lire(morceaux, 2)        → joue la liste à partir du 3e morceau
//   lecteur.ajouterALaFile(morceaux) → les ajoute après les autres
//   lecteur.estEnCours(morceau.id)   → true si c'est le morceau joué
//
// Le son vient du lecteur YouTube intégré (IFrame Player API), piloté
// ici en JavaScript. La vidéo de chaque morceau est trouvée par
// services/ecoute.js au moment où on le lance.
//
// États possibles ("etat") :
//   'recherche'     on cherche la vidéo du morceau
//   'chargement'    la vidéo se charge (ou se met en mémoire tampon)
//   'lecture'       ça joue
//   'pause'         en pause (ou fin de la file)
//   'indisponible'  aucune vidéo trouvée, ou vidéo devenue illisible
//   'erreur'        le lecteur YouTube n'a pas pu être chargé (hors ligne…)
// =============================================================
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { chargerApiYouTube } from '../utils/youtube'
import { trouverVideo, proposerVideo, oublierVideo } from '../services/ecoute'
import { lire as lireStockage, ecrire as ecrireStockage } from '../utils/stockage'

const LecteurContext = createContext(null)

// Codes d'état envoyés par le lecteur YouTube
const YT_FIN = 0
const YT_LECTURE = 1
const YT_PAUSE = 2
const YT_TAMPON = 3

export function LecteurProvider({ children }) {
  const [file, setFile] = useState([]) // la file d'attente (liste de morceaux)
  const [index, setIndex] = useState(0) // position du morceau en cours dans la file
  const [etat, setEtat] = useState('pause')
  const [cause, setCause] = useState(null) // 'aucuneVideo' | 'videoIllisible' (si indisponible)
  const [temps, setTemps] = useState({ actuel: 0, duree: 0 })
  const [volume, setVolumeState] = useState(() => lireStockage('volume', 80))

  // Les "ref" gardent des valeurs SANS ré-afficher le composant. Elles sont
  // indispensables ici car le lecteur YouTube nous appelle plus tard
  // (fin du morceau, erreur…) et doit lire les valeurs ACTUELLES.
  const lecteurYT = useRef(null) // l'objet YT.Player
  const conteneur = useRef(null) // la zone de la page où placer la vidéo
  const attenteConteneur = useRef(null) // pour attendre que cette zone existe
  const fileRef = useRef([])
  const indexRef = useRef(0)
  const jeton = useRef(0) // numéro de la dernière demande (ignore les réponses périmées)
  const volumeRef = useRef(volume)

  // Le composant <Lecteur> nous donne sa zone vidéo dès qu'il est affiché.
  function attacherConteneur(element) {
    conteneur.current = element
    if (element && attenteConteneur.current) {
      attenteConteneur.current(element)
      attenteConteneur.current = null
    }
  }
  function attendreConteneur() {
    if (conteneur.current) return Promise.resolve(conteneur.current)
    return new Promise((resoudre) => (attenteConteneur.current = resoudre))
  }

  // Cœur du lecteur : jouer le morceau n°i de la file.
  async function charger(nouvelleFile, i) {
    const morceau = nouvelleFile[i]
    if (!morceau) return
    fileRef.current = nouvelleFile
    indexRef.current = i
    setFile(nouvelleFile)
    setIndex(i)
    setTemps({ actuel: 0, duree: 0 })
    setCause(null)
    setEtat('recherche')
    lecteurYT.current?.pauseVideo?.()
    const monJeton = ++jeton.current

    // 1. Trouver la vidéo (cache → import → Discogs → recherche)
    const video = await trouverVideo(morceau)
    if (monJeton !== jeton.current) return // une autre demande est arrivée entre-temps
    if (!video) {
      setCause('aucuneVideo')
      setEtat('indisponible')
      return
    }
    setEtat('chargement')

    try {
      // 2. Charger le script YouTube (une seule fois) et attendre la zone vidéo
      const YT = await chargerApiYouTube()
      const zone = await attendreConteneur()
      if (monJeton !== jeton.current) return

      // 3. Lecteur déjà créé ? On change juste de vidéo. Sinon, on le crée.
      if (lecteurYT.current) {
        lecteurYT.current.loadVideoById(video.videoId)
        return
      }
      // YouTube REMPLACE l'élément donné par son <iframe> : on lui donne
      // un élément créé à la main, pour ne pas toucher à ceux de React.
      const cible = document.createElement('div')
      zone.replaceChildren(cible)
      lecteurYT.current = new YT.Player(cible, {
        videoId: video.videoId,
        width: '100%',
        height: '100%',
        // youtube-nocookie : version de YouTube qui dépose moins de cookies (RGPD)
        host: 'https://www.youtube-nocookie.com',
        playerVars: { autoplay: 1, playsinline: 1, rel: 0 },
        events: {
          onReady: (e) => {
            e.target.setVolume(volumeRef.current)
            e.target.playVideo()
          },
          onStateChange: (e) => surChangementYouTube(e.data),
          onError: () => surErreurYouTube(),
        },
      })
    } catch {
      if (monJeton === jeton.current) setEtat('erreur')
    }
  }

  function surChangementYouTube(code) {
    if (code === YT_LECTURE) setEtat('lecture')
    else if (code === YT_PAUSE) setEtat('pause')
    else if (code === YT_TAMPON) setEtat('chargement')
    else if (code === YT_FIN) {
      // Morceau terminé : on passe au suivant, s'il y en a un.
      const suivant = indexRef.current + 1
      if (suivant < fileRef.current.length) charger(fileRef.current, suivant)
      else setEtat('pause')
    }
  }

  // Vidéo supprimée, privée, bloquée dans le pays ou non intégrable :
  // on l'oublie (cache) et on propose d'en indiquer une autre.
  function surErreurYouTube() {
    const morceau = fileRef.current[indexRef.current]
    if (morceau) oublierVideo(morceau.id)
    setCause('videoIllisible')
    setEtat('indisponible')
  }

  // Barre de progression : on relit la position toutes les 500 ms pendant la lecture.
  useEffect(() => {
    if (etat !== 'lecture') return
    const minuteur = setInterval(() => {
      const yt = lecteurYT.current
      if (yt?.getCurrentTime) setTemps({ actuel: yt.getCurrentTime(), duree: yt.getDuration() })
    }, 500)
    return () => clearInterval(minuteur)
  }, [etat])

  // ---------- Actions disponibles pour les composants ----------
  const morceauCourant = file[index] ?? null

  const valeur = {
    file,
    index,
    morceauCourant,
    etat,
    cause,
    temps,
    volume,
    attacherConteneur,
    estEnCours: (morceauId) => morceauCourant?.id === morceauId,

    lire: (morceaux, depart = 0) => charger(morceaux, depart),
    choisir: (i) => charger(fileRef.current, i),
    ajouterALaFile: (morceaux) => {
      if (fileRef.current.length === 0) return charger(morceaux, 0)
      const nouvelle = [...fileRef.current, ...morceaux]
      fileRef.current = nouvelle
      setFile(nouvelle)
    },
    retirerDeLaFile: (i) => {
      if (i === indexRef.current) return // on ne retire pas le morceau en cours
      const nouvelle = fileRef.current.filter((_, j) => j !== i)
      if (i < indexRef.current) indexRef.current -= 1
      fileRef.current = nouvelle
      setFile(nouvelle)
      setIndex(indexRef.current)
    },
    basculer: () => {
      const yt = lecteurYT.current
      if (!yt?.getPlayerState) return
      if (etat === 'lecture') yt.pauseVideo()
      else yt.playVideo()
    },
    suivant: () => {
      if (indexRef.current + 1 < fileRef.current.length) charger(fileRef.current, indexRef.current + 1)
    },
    precedent: () => {
      // Comme sur tous les lecteurs : après 3 s, "précédent" revient au début du morceau.
      const yt = lecteurYT.current
      if (yt?.getCurrentTime && yt.getCurrentTime() > 3 && etat !== 'indisponible') yt.seekTo(0, true)
      else if (indexRef.current > 0) charger(fileRef.current, indexRef.current - 1)
    },
    chercher: (secondes) => {
      lecteurYT.current?.seekTo?.(secondes, true)
      setTemps((t) => ({ ...t, actuel: secondes }))
    },
    changerVolume: (v) => {
      volumeRef.current = v
      setVolumeState(v)
      ecrireStockage('volume', v)
      lecteurYT.current?.setVolume?.(v)
    },
    // "Proposer une vidéo" pour le morceau en cours, puis on le relance.
    proposer: async (lien) => {
      await proposerVideo(fileRef.current[indexRef.current], lien)
      await charger(fileRef.current, indexRef.current)
    },
    fermer: () => {
      jeton.current += 1
      lecteurYT.current?.destroy?.()
      lecteurYT.current = null
      conteneur.current = null
      fileRef.current = []
      indexRef.current = 0
      setFile([])
      setIndex(0)
      setEtat('pause')
    },
  }

  return <LecteurContext.Provider value={valeur}>{children}</LecteurContext.Provider>
}

// eslint-disable-next-line react/only-export-components
export function useLecteur() {
  return useContext(LecteurContext)
}
