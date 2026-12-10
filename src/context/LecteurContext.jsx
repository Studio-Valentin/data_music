// =============================================================
// LecteurContext.jsx — Le lecteur audio, partagé par tout le site.
//
// Il est placé AU-DESSUS des pages : la musique continue quand on
// navigue d'une page à l'autre. N'importe quel composant peut :
//   const lecteur = useLecteur()
//   lecteur.lire(morceaux, 2)        → joue la liste à partir du 3e morceau
//   lecteur.lire(morceaux)           → joue la liste depuis le début (ou mélangée)
//   lecteur.lire(morceaux, 2, { playlistId }) → …en retenant la playlist d'origine
//                                      (le lecteur propose alors la corbeille)
//   { sauter: 10 } : depuis une pochette, passer les premiers morceaux sans vidéo
//   lecteur.ajouterALaFile(morceaux) → les ajoute après les autres
//   lecteur.estEnCours(morceau.id)   → true si c'est le morceau joué
//   lecteur.basculerAleatoire()      → lecture aléatoire (on / off)
//
// Lecture aléatoire : on garde toujours DEUX ordres.
//   - l'ordre « d'origine », celui demandé (la playlist, le disque…) ;
//   - la file réellement jouée, mélangée si l'aléatoire est activé.
// Activer l'aléatoire mélange les morceaux, en gardant le morceau en cours
// en tête ; le désactiver remet l'ordre d'origine, sans couper le morceau.
// Le choix est mémorisé dans le navigateur.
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
import { melanger } from '../utils/melanger'

const LecteurContext = createContext(null)

// Codes d'état envoyés par le lecteur YouTube
const YT_FIN = 0
const YT_LECTURE = 1
const YT_PAUSE = 2
const YT_TAMPON = 3

// Un même morceau peut figurer deux fois dans une file : chaque entrée
// reçoit donc un numéro unique (« cleFile »), pour retrouver sa place
// quand on passe d'un ordre à l'autre.
let compteurFile = 0
const marquer = (morceaux) => morceaux.map((m) => ({ ...m, cleFile: ++compteurFile }))

export function LecteurProvider({ children }) {
  const [file, setFile] = useState([]) // la file d'attente (liste de morceaux)
  const [index, setIndex] = useState(0) // position du morceau en cours dans la file
  const [etat, setEtat] = useState('pause')
  const [cause, setCause] = useState(null) // 'aucuneVideo' | 'videoIllisible' | 'limite' (si indisponible)
  const [temps, setTemps] = useState({ actuel: 0, duree: 0 })
  const [volume, setVolumeState] = useState(() => lireStockage('volume', 80))
  const [aleatoire, setAleatoire] = useState(() => lireStockage('aleatoire', false) === true)
  const [muet, setMuet] = useState(false) // son coupé (le réglage du niveau est impossible sur iPhone)
  const muetRef = useRef(false)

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
  const origineRef = useRef([]) // la file dans l'ordre demandé (pour quitter l'aléatoire)
  const aleatoireRef = useRef(aleatoire)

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
  // jouer = false : on le prépare, en pause.
  // sauter : si le morceau n'a pas de vidéo, essayer les suivants (au plus ce nombre).
  // recherche : autoriser la recherche sur YouTube (quota limité).
  async function charger(nouvelleFile, i, { jouer = true, sauter = 0, recherche = true } = {}) {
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
    const video = await trouverVideo(morceau, { recherche })
    if (monJeton !== jeton.current) return // une autre demande est arrivée entre-temps
    if (!video?.videoId) {
      // Les morceaux sautés ne déclenchent pas de recherche
      if (sauter > 0 && i + 1 < nouvelleFile.length) return charger(nouvelleFile, i + 1, { jouer, sauter: sauter - 1, recherche: false })
      setCause(video?.limite ? 'limite' : 'aucuneVideo')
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
        if (jouer) return lecteurYT.current.loadVideoById(video.videoId)
        lecteurYT.current.cueVideoById(video.videoId) // prête, sans démarrer
        setEtat('pause')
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
        playerVars: { autoplay: jouer ? 1 : 0, playsinline: 1, rel: 0 },
        events: {
          onReady: (e) => {
            e.target.setVolume(volumeRef.current)
            if (muetRef.current) e.target.mute()
            else e.target.unMute()
            if (jouer) e.target.playVideo()
            else setEtat('pause')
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

  // Range la file. En aléatoire : si on a cliqué un morceau précis, il passe
  // en premier et les autres sont mélangés ; « Écouter » (sans départ) mélange
  // tout. Sinon : l'ordre demandé.
  function lancer(morceaux, depart, { playlistId, sauter = 0 } = {}) {
    const entrees = marquer(playlistId ? morceaux.map((m) => ({ ...m, playlistId })) : morceaux)
    origineRef.current = entrees
    if (!aleatoireRef.current) return charger(entrees, depart ?? 0, { sauter })
    if (depart === undefined) return charger(melanger(entrees), 0, { sauter })
    const premier = entrees[depart]
    if (!premier) return
    return charger([premier, ...melanger(entrees.filter((_, j) => j !== depart))], 0, { sauter })
  }

  // Change l'ordre de la file SANS relancer le morceau en cours.
  function reordonner(nouvelle, nouvelIndex) {
    fileRef.current = nouvelle
    indexRef.current = nouvelIndex
    setFile(nouvelle)
    setIndex(nouvelIndex)
  }

  function fermer() {
    jeton.current += 1
    lecteurYT.current?.destroy?.()
    lecteurYT.current = null
    conteneur.current = null
    fileRef.current = []
    origineRef.current = []
    indexRef.current = 0
    setFile([])
    setIndex(0)
    setEtat('pause')
  }

  // Retire de la file un morceau autre que celui en cours.
  function retirerDeLaFile(i) {
    if (i === indexRef.current) return
    const retire = fileRef.current[i]
    origineRef.current = origineRef.current.filter((m) => m.cleFile !== retire?.cleFile)
    reordonner(
      fileRef.current.filter((_, j) => j !== i),
      i < indexRef.current ? indexRef.current - 1 : indexRef.current,
    )
  }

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
    aleatoire,
    attacherConteneur,
    estEnCours: (morceauId) => morceauCourant?.id === morceauId,

    lire: (morceaux, depart, options) => lancer(morceaux, depart, options),
    choisir: (i) => charger(fileRef.current, i),
    ajouterALaFile: (morceaux) => {
      if (fileRef.current.length === 0) return lancer(morceaux)
      const entrees = marquer(morceaux)
      origineRef.current = [...origineRef.current, ...entrees]
      // En aléatoire, les nouveaux morceaux se mêlent à ceux qui restent à jouer
      const nouvelle = aleatoireRef.current
        ? [...fileRef.current.slice(0, indexRef.current + 1), ...melanger([...fileRef.current.slice(indexRef.current + 1), ...entrees])]
        : [...fileRef.current, ...entrees]
      reordonner(nouvelle, indexRef.current)
    },
    retirerDeLaFile,
    // Retire un morceau repéré par son numéro de file, MÊME celui en cours
    // (il vient d'être supprimé de sa playlist) : on passe alors au suivant.
    // N'utilise que des « ref » : appelable après une attente (suppression).
    retirerEntree: (cle) => {
      const i = fileRef.current.findIndex((m) => m.cleFile === cle)
      if (i < 0) return
      if (i !== indexRef.current) return retirerDeLaFile(i)
      origineRef.current = origineRef.current.filter((m) => m.cleFile !== cle)
      const nouvelle = fileRef.current.filter((_, j) => j !== i)
      if (!nouvelle.length) return fermer()
      const enPause = lecteurYT.current?.getPlayerState?.() === YT_PAUSE
      // C'était le dernier : on revient au précédent, sans le lancer
      if (i === nouvelle.length) return charger(nouvelle, i - 1, { jouer: false })
      return charger(nouvelle, i, { jouer: !enPause })
    },
    basculerAleatoire: () => {
      const active = !aleatoireRef.current
      aleatoireRef.current = active
      setAleatoire(active)
      ecrireStockage('aleatoire', active)
      const courant = fileRef.current[indexRef.current]
      if (!courant) return // rien en cours : le choix servira à la prochaine écoute
      if (active) {
        // Le morceau en cours reste en tête ; tous les autres sont mélangés
        reordonner([courant, ...melanger(fileRef.current.filter((_, j) => j !== indexRef.current))], 0)
      } else {
        // Retour à l'ordre d'origine, à la place du morceau en cours
        const position = origineRef.current.findIndex((m) => m.cleFile === courant.cleFile)
        reordonner(origineRef.current, Math.max(0, position))
      }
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
    muet,
    basculerSon: () => {
      const coupe = !muetRef.current
      muetRef.current = coupe
      setMuet(coupe)
      if (coupe) lecteurYT.current?.mute?.()
      else lecteurYT.current?.unMute?.()
    },
    changerVolume: (v) => {
      // Monter ou baisser le curseur remet le son
      if (muetRef.current) {
        muetRef.current = false
        setMuet(false)
        lecteurYT.current?.unMute?.()
      }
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
    fermer,
  }

  return <LecteurContext.Provider value={valeur}>{children}</LecteurContext.Provider>
}

// eslint-disable-next-line react/only-export-components
export function useLecteur() {
  return useContext(LecteurContext)
}
