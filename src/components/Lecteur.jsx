// =============================================================
// Lecteur.jsx — Le lecteur fixé en bas de l'écran.
//
// Il n'apparaît que lorsqu'une file d'attente existe, et reste affiché
// pendant la navigation (il est placé dans App.jsx, hors des pages).
//
// Contenu (carte centrée en bas ; sur mobile, au-dessus de la barre d'onglets) :
//   - la vidéo YouTube, affichée en CARRÉ de 200 × 200 px : c'est la plus
//     petite taille autorisée, et elle doit rester VISIBLE (les conditions
//     de YouTube interdisent de la cacher ou de la réduire davantage)
//   - titre et artiste du morceau, lien vers la fiche du disque
//   - barre de progression, puis partager / + / ⋯
//   - commandes : aléatoire, précédent / lecture / suivant, son
//   - file d'attente (bouton) et fermer
//   - la file d'attente (dépliable), avec la pochette de chaque morceau
//   - si aucune vidéo : message + « Proposer une vidéo »
//
// Sur mobile (< 600 px), la disposition change (voir composants.css) :
//   - une poignée très fine en haut du cadre : on peut balayer ;
//   - la vidéo à gauche ; à sa droite : la file (à gauche) et fermer (à
//     droite) en haut, puis titre, artiste et progression (alignés à gauche,
//     le bloc centré en hauteur), et partager / + / ⋯ en bas à droite ;
//   - sous la vidéo, une ligne sur toute la largeur : aléatoire à gauche,
//     précédent / lecture / suivant au centre, son à droite.
//   Déplier la file fait monter le lecteur jusqu'en haut de l'écran (la
//   vidéo reste visible, en haut) ; un balayage vers le haut la déplie, vers
//   le bas la replie. Le lecteur suit le doigt pendant le geste, puis finit
//   sa course en douceur (ease-in-out). Le bouton « file » fait la même
//   chose (clavier, lecteurs d'écran), et Échap la replie.
// =============================================================
import { memo, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { gsap, useGSAP } from '../animations/gsapSetup'
import { useLecteur } from '../context/LecteurContext'
import { useAuth } from '../context/AuthContext'
import useVersConnexion from '../hooks/useVersConnexion'
import ActionsMorceau from './ActionsMorceau'
import Icone from './Icone'
import useChargement from '../hooks/useChargement'
import { resumesDisques } from '../utils/pochettes'
import Egaliseur from './Egaliseur'
import Vignette from './Vignette'

// Glissement vertical (mobile) : le geste devient un glissement au-delà de
// 8 px, s'il est plus vertical qu'horizontal. Au lâcher, un geste rapide
// (plus de 0,4 px par milliseconde) décide du sens ; sinon, c'est la position
// atteinte (plus de la moitié du chemin ou non).
const SEUIL_GLISSEMENT = 8
const VITESSE_LANCER = 0.4
const estMobile = () => window.matchMedia('(max-width: 599px)').matches

// 125 secondes → "2:05"
function minutes(secondes) {
  const s = Math.max(0, Math.floor(secondes || 0))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// Formulaire "Proposer une vidéo" (affiché quand le morceau n'a pas de vidéo).
// La vidéo proposée est gardée sur le compte : un visiteur voit à la place
// un lien vers la connexion.
function ProposerVideo({ morceau }) {
  const { t } = useTranslation()
  const { proposer } = useLecteur()
  const { estConnecte } = useAuth()
  const versConnexion = useVersConnexion()
  const [lien, setLien] = useState('')
  const [erreur, setErreur] = useState('')
  // Lien de recherche YouTube tout prêt : l'utilisateur n'a plus qu'à copier l'adresse d'une vidéo.
  const recherche = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${morceau.artiste} ${morceau.titre}`)}`

  async function envoyer(e) {
    e.preventDefault()
    setErreur('')
    try {
      await proposer(lien)
      setLien('')
    } catch (err) {
      setErreur(t(err.message))
    }
  }

  if (!estConnecte)
    return (
      <p className="lecteur__proposer note-bas">
        <button type="button" className="btn btn--lien" onClick={versConnexion}>
          {t('lecteur.erreurs.connexion')}
        </button>
      </p>
    )

  return (
    <form className="lecteur__proposer" onSubmit={envoyer} noValidate>
      <label className="champ">
        <span>{t('lecteur.proposer.libelle')}</span>
        <span className="lecteur__proposer-ligne">
          <input type="url" inputMode="url" placeholder="https://youtu.be/…" value={lien} onChange={(e) => setLien(e.target.value)} />
          <button type="submit" className="btn btn--petit btn--plein" disabled={!lien.trim()}>
            {t('lecteur.proposer.bouton')}
          </button>
        </span>
      </label>
      <a href={recherche} target="_blank" rel="noreferrer" className="note-bas">
        {t('lecteur.proposer.chercher')} <Icone nom="externe" taille={14} />
      </a>
      {erreur && (
        <p className="message message--erreur" role="alert">
          {erreur}
        </p>
      )}
    </form>
  )
}

// Petit visuel d'un morceau de la file : la pochette du disque si on la
// connaît, sinon l'image de sa vidéo YouTube, sinon une vignette générée.
function VisuelMorceau({ morceau: m, pochette }) {
  const [cassee, setCassee] = useState(null) // adresse de l'image qui n'a pas pu se charger
  const image = pochette || (m.videoId ? `https://i.ytimg.com/vi/${m.videoId}/default.jpg` : null)
  return (
    <span className="lecteur__file-visuel" aria-hidden="true">
      {image && cassee !== image ? <img src={image} alt="" loading="lazy" decoding="async" onError={() => setCassee(image)} /> : <Vignette id={m.disqueId ?? m.id} texte={m.disqueTitre ?? m.titre} />}
    </span>
  )
}

// Une ligne de la file : numéro, visuel, titre ; puis + et le menu ⋯
// (partager, retirer de la file, supprimer de la playlist).
// memo : la ligne n'est redessinée que si son morceau, son numéro, son état
// « en cours » ou sa pochette changent, et pas à chaque mise à jour de la
// progression (toutes les 500 ms). Les fonctions choisir / retirer peuvent
// être ignorées : celles du lecteur lisent la file à jour (références).
const LigneFile = memo(
  function LigneFile({ morceau: m, numero, active, pochette, choisir, retirer }) {
    return (
      <li className={active ? 'lecteur__file-ligne lecteur__file-ligne--active' : 'lecteur__file-ligne'} aria-current={active ? 'true' : undefined}>
        <button type="button" className="lecteur__file-choix" onClick={choisir}>
          <span className="lecteur__file-num">{numero}</span>
          <VisuelMorceau morceau={m} pochette={pochette} />
          <span className="lecteur__file-texte">
            {m.titre} <span className="lecteur__artiste">· {m.artiste}</span>
          </span>
        </button>
        {/* Le morceau en cours ne se retire pas de la file */}
        <ActionsMorceau morceau={m} dansLaFile retirer={active ? null : retirer} />
      </li>
    )
  },
  (a, b) => a.morceau === b.morceau && a.numero === b.numero && a.active === b.active && a.pochette === b.pochette,
)

export default function Lecteur() {
  const { t } = useTranslation()
  const {
    file,
    index,
    morceauCourant,
    etat,
    cause,
    temps,
    volume,
    aleatoire,
    attacherConteneur,
    fermer,
    chercher,
    precedent,
    basculer,
    suivant,
    changerVolume,
    choisir,
    retirerDeLaFile,
    basculerAleatoire,
    muet,
    basculerSon,
  } = useLecteur()
  const [fileOuverte, setFileOuverte] = useState(false)
  // Mobile : la file est préparée en arrière-plan (cachée) dès que le lecteur
  // est là, pour que le glissement n'ait plus qu'à la révéler, sans à-coup.
  const [filePrete, setFilePrete] = useState(false)
  const fileAffichee = fileOuverte || filePrete
  const racine = useRef(null)
  const hauteurReplie = useRef(0) // hauteur du lecteur replié (mobile), en px
  const moteur = useRef(null) // { ouvrir, fermer } : dépliage animé (mobile)
  const present = Boolean(morceauCourant)

  // Pochettes de la file : chargées seulement quand on l'ouvre (une seule
  // demande par disque pour toute la visite, voir utils/pochettes.js).
  const idsFile = fileAffichee ? [...new Set(file.map((m) => m.disqueId).filter(Boolean))] : []
  const { donnees: resumes } = useChargement(() => (idsFile.length ? resumesDisques(idsFile) : Promise.resolve([])), [idsFile.join(',')])
  const pochetteDe = new Map((resumes ?? []).filter(Boolean).map((d) => [d.id, d.thumb || d.image]))

  // Entrée du lecteur : il glisse depuis le bas (GSAP), une fois à l'apparition.
  useGSAP(
    () => {
      if (!morceauCourant || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      gsap.from(racine.current, { y: 40, opacity: 0, duration: 0.4, ease: 'power2.out', clearProps: 'transform,opacity' })
    },
    { dependencies: [Boolean(morceauCourant)] },
  )

  // On réserve de la place en bas de la page, de la hauteur du lecteur,
  // pour qu'il ne cache jamais la fin du contenu.
  useEffect(() => {
    const element = racine.current
    if (!element) return
    const observateur = new ResizeObserver(() => {
      // File dépliée en plein écran (mobile) : on garde la hauteur du lecteur replié
      if (estMobile() && element.classList.contains('lecteur--deplie')) return
      hauteurReplie.current = element.offsetHeight
      document.documentElement.style.setProperty('--hauteur-lecteur', `${element.offsetHeight + 32}px`)
    })
    observateur.observe(element)
    return () => {
      observateur.disconnect()
      document.documentElement.style.removeProperty('--hauteur-lecteur')
    }
  }, [morceauCourant])

  // Préparer la file quand le téléphone n'a rien d'autre à faire (Safari n'a
  // pas requestIdleCallback : simple délai à la place).
  useEffect(() => {
    if (!present || !estMobile()) return
    const preparer = () => setFilePrete(true)
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(preparer, { timeout: 2000 })
      return () => window.cancelIdleCallback(id)
    }
    const id = setTimeout(preparer, 1200)
    return () => clearTimeout(id)
  }, [present])

  // ---------- Gestes tactiles et dépliage (mobile) ----------
  // Écouteurs posés à la main sur le lecteur : React n'écoute « touchmove »
  // qu'en mode passif, il ne pourrait pas empêcher la page de défiler. Bonus :
  // les fenêtres ouvertes depuis le lecteur (rendues ailleurs dans la page)
  // n'envoient pas leurs touchers ici.
  //
  // 1. Un doigt posé sur le lecteur (ou la molette au-dessus de lui) ne fait
  //    jamais défiler la page derrière. Exceptions : la file d'attente, qui
  //    défile, et la barre de progression glissée à l'horizontale. La vidéo
  //    YouTube (iframe) ne nous transmet pas ses touchers : elle est protégée
  //    à part, par le « piège à défilement » de .lecteur__ecran (CSS).
  //
  // 2. Glissement : déplié, le lecteur occupe tout l'écran. Pendant le geste,
  //    on le fait descendre de « decalage » px (translateY) et on rogne d'autant
  //    son bas (clip-path) : son bord haut suit le doigt, son bord bas reste
  //    fixe au-dessus des onglets. decalage = 0 : tout en haut (déplié) ;
  //    decalage = ecartMax() : à la hauteur du lecteur replié.
  useEffect(() => {
    const el = racine.current
    if (!el) return
    const estDeplie = () => el.classList.contains('lecteur--deplie')
    const ecartMax = () => Math.max(0, el.offsetHeight - hauteurReplie.current)
    let decalage = 0
    let animation = null
    let origine = null // où le doigt s'est posé (pour la barre de progression)
    let geste = null // geste qui peut devenir un glissement : { x, y, dansLaFile, dejaDefilee }
    let glisse = null // glissement en cours : { base, max, y0, points }

    function poser(d) {
      decalage = d
      el.style.transform = d ? `translateY(${d}px)` : ''
      el.style.clipPath = d ? `inset(-40px 0 ${d}px 0 round 0 0 var(--rayon-carte) var(--rayon-carte))` : ''
    }
    // Passe en disposition dépliée (la file s'affiche) sans que rien ne bouge
    // à l'écran : on le pose aussitôt à la hauteur du lecteur replié.
    function deplier() {
      flushSync(() => setFileOuverte(true))
      poser(ecartMax())
    }
    function replier() {
      flushSync(() => setFileOuverte(false))
      poser(0)
    }
    // Fin de course en douceur, plus courte s'il reste peu de chemin.
    // Depuis l'arrêt (bouton, doigt immobile) : ease-in-out (power2.inOut).
    // Après un lancer, le lecteur file déjà à la vitesse du doigt : repartir
    // de zéro ferait un à-coup. On reprend donc cette vitesse, puis on ralentit
    // jusqu'à l'arrêt. Courbe de Hermite : f(0) = 0, f(1) = 1, pente de départ
    // « pente » (vitesse du doigt rapportée au trajet), pente d'arrivée 0.
    //   f(t) = (pente − 2)·t³ + (3 − 2·pente)·t² + pente·t
    // Avec pente = 0, c'est un ease-in-out ; elle reste ≤ 3 pour que f ne
    // dépasse jamais la cible.
    function animerVers(cible, apres, vitesse = 0) {
      animation?.kill()
      const max = ecartMax() || 1
      const distance = Math.abs(cible - decalage)
      const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      let duree = reduit ? 0 : 0.22 + (0.23 * distance) / max
      // Vitesse du doigt dans le sens du trajet, en px par seconde
      const v = distance > 1 ? Math.max(0, vitesse * Math.sign(cible - decalage)) * 1000 : 0
      if (v && duree) duree = Math.max(0.18, Math.min(duree, (2.5 * distance) / v))
      const pente = v && duree ? Math.min(3, (v * duree) / distance) : 0
      const ease = pente > 0.15 ? (t) => (pente - 2) * t ** 3 + (3 - 2 * pente) * t ** 2 + pente * t : 'power2.inOut'
      const etat = { d: decalage }
      animation = gsap.to(etat, {
        d: cible,
        duration: duree,
        ease,
        onUpdate: () => poser(etat.d),
        onComplete: () => {
          animation = null
          apres?.()
        },
      })
    }
    function ouvrir() {
      if (!estDeplie()) deplier()
      animerVers(0)
    }
    function fermer() {
      if (estDeplie()) animerVers(ecartMax(), replier)
    }
    moteur.current = { ouvrir, fermer }

    // y0 : point de contact du doigt, pour que le lecteur le suive au pixel près
    function commencerGlissement(y0, y) {
      animation?.kill()
      animation = null
      if (!estDeplie()) deplier()
      glisse = { base: decalage, max: ecartMax(), y0, points: [[performance.now(), y]] }
    }

    const debut = (e) => {
      const t = e.touches[0]
      origine = { x: t.clientX, y: t.clientY }
      geste = null
      // Les champs de texte (« Proposer une vidéo ») gardent leurs gestes. La
      // barre de progression, non : le téléphone « aimante » le doigt vers
      // elle dès qu'on touche à côté. Glisser à l'horizontale la règle toujours.
      if (!estMobile() || e.touches.length !== 1 || e.target.closest('input:not([type="range"]), textarea')) return
      if (!estDeplie()) setFilePrete(true) // au cas où elle ne serait pas encore prête
      const liste = e.target.closest('.lecteur__file')
      geste = { x: t.clientX, y: t.clientY, dansLaFile: Boolean(liste), dejaDefilee: (liste?.scrollTop ?? 0) > 0 }
      // Doigt posé pendant une animation : on rattrape le lecteur au vol
      if (animation) commencerGlissement(t.clientY, t.clientY)
    }

    const bouge = (e) => {
      const t = e.touches[0]
      if (geste && !glisse) {
        const dx = t.clientX - geste.x
        const dy = t.clientY - geste.y
        if (Math.abs(dx) > SEUIL_GLISSEMENT && Math.abs(dx) >= Math.abs(dy)) geste = null // geste horizontal : pas pour nous
        else if (Math.abs(dy) > SEUIL_GLISSEMENT) {
          // Replié : seulement vers le haut. Déplié : seulement vers le bas, et
          // pas depuis une file déjà défilée (le geste sert à remonter la liste).
          const permis = estDeplie() ? dy > 0 && !geste.dejaDefilee : dy < 0 && !geste.dansLaFile
          if (permis) commencerGlissement(geste.y, t.clientY)
          else geste = null
        }
      }
      if (glisse) {
        if (e.cancelable) e.preventDefault()
        poser(Math.min(glisse.max, Math.max(0, glisse.base + t.clientY - glisse.y0)))
        glisse.points = [...glisse.points.slice(-4), [performance.now(), t.clientY]]
        return
      }
      // Pas de glissement : la page derrière ne défile pas (sauf exceptions)
      if (!e.cancelable || e.target.closest('.lecteur__file')) return
      if (e.target.matches('input[type="range"]') && origine && Math.abs(t.clientX - origine.x) >= Math.abs(t.clientY - origine.y)) return
      e.preventDefault()
    }

    const finir = () => {
      geste = null
      if (!glisse) return
      const { max, points } = glisse
      glisse = null
      // Vitesse des 100 dernières ms du geste (px par ms ; négative = vers le haut)
      const [t1, y1] = points[points.length - 1]
      const [t0, y0] = points.find(([t]) => t >= t1 - 100)
      const vitesse = t1 > t0 ? (y1 - y0) / (t1 - t0) : 0
      const versLeHaut = vitesse < -VITESSE_LANCER || (vitesse <= VITESSE_LANCER && decalage < max / 2)
      if (versLeHaut) animerVers(0, null, vitesse)
      else animerVers(max, replier, vitesse)
    }

    // Molette ou pavé tactile (ordinateur) : la page ne défile pas, sauf dans la file
    const molette = (e) => !e.target.closest('.lecteur__file') && e.preventDefault()

    el.addEventListener('touchstart', debut, { passive: true })
    el.addEventListener('touchmove', bouge, { passive: false })
    el.addEventListener('touchend', finir)
    el.addEventListener('touchcancel', finir)
    el.addEventListener('wheel', molette, { passive: false })
    return () => {
      animation?.kill()
      moteur.current = null
      el.removeEventListener('touchstart', debut)
      el.removeEventListener('touchmove', bouge)
      el.removeEventListener('touchend', finir)
      el.removeEventListener('touchcancel', finir)
      el.removeEventListener('wheel', molette)
    }
  }, [present])

  if (!morceauCourant) return null

  // Bouton « file » et Échap : sur mobile, dépliage animé ; sur ordinateur,
  // la file s'affiche simplement sous les commandes.
  function basculerFile() {
    if (estMobile() && moteur.current) return fileOuverte ? moteur.current.fermer() : moteur.current.ouvrir()
    setFileOuverte((o) => !o)
  }

  const enLecture = etat === 'lecture'
  const messages = {
    recherche: t('lecteur.etats.recherche'),
    erreur: t('lecteur.etats.erreur'),
    indisponible: t(`lecteur.etats.${cause ?? 'aucuneVideo'}`),
  }

  return (
    <aside
      ref={racine}
      className={fileOuverte ? 'lecteur lecteur--deplie' : 'lecteur'}
      aria-label={t('lecteur.titre')}
      onKeyDown={(e) => e.key === 'Escape' && fileOuverte && racine.current?.contains(e.target) && basculerFile()}
    >
      {/* Poignée (mobile) : visuellement un trait très fin en haut du cadre ;
          en réalité une bande invisible sur toute la largeur, qui déborde un
          peu au-dessus du lecteur, pour attraper le doigt facilement. */}
      <span className="lecteur__poignee" aria-hidden="true" />

      {/* Zone vidéo : le lecteur YouTube s'y installe. Les messages se superposent. */}
      <div className="lecteur__ecran">
        <div ref={attacherConteneur} className="lecteur__video" />
        {messages[etat] && (
          <div className="lecteur__message" role="status">
            {etat === 'recherche' && <span className="lecteur__spinner" aria-hidden="true" />}
            <p>{messages[etat]}</p>
          </div>
        )}
      </div>

      {/* Les blocs ci-dessous sont placés par la grille CSS (grid-template-areas),
          différemment sur bureau et sur mobile : voir composants.css. */}
      <div className="lecteur__titres">
        <Egaliseur actif={enLecture} />
        <div className="lecteur__textes">
          <strong className="lecteur__titre">{morceauCourant.titre}</strong>
          <span className="lecteur__artiste">
            {morceauCourant.artiste}
            {morceauCourant.disqueId && morceauCourant.disqueTitre && (
              <>
                {' · '}
                <Link to={`/disque/${morceauCourant.disqueId}`}>{morceauCourant.disqueTitre}</Link>
              </>
            )}
          </span>
        </div>
      </div>

      {/* Outils du morceau : partager, + (ajouter à une playlist), ⋯ (supprimer de la playlist) */}
      <div className="lecteur__outils">
        <ActionsMorceau key={morceauCourant.cleFile} morceau={morceauCourant} />
      </div>

      {/* Coin : file d'attente et fermer (sur mobile : en haut de la colonne
          de droite, file à gauche, fermer à droite) */}
      <div className="lecteur__coin">
        {/* Bouton compact : icône + nombre ; le libellé complet est lu par les lecteurs d'écran */}
        <button
          type="button"
          className="lecteur__bouton lecteur__file-bouton"
          aria-expanded={fileOuverte}
          aria-label={t('lecteur.file', { count: file.length })}
          title={t('lecteur.file', { count: file.length })}
          onClick={basculerFile}
        >
          <Icone nom="file" />
          <span className="chiffres" aria-hidden="true">
            {file.length}
          </span>
        </button>
        <button type="button" className="lecteur__bouton lecteur__fermer" onClick={fermer} aria-label={t('lecteur.fermer')} title={t('lecteur.fermer')}>
          <Icone nom="fermer" />
        </button>
      </div>

      {etat === 'indisponible' && <ProposerVideo key={morceauCourant.id} morceau={morceauCourant} />}

      {/* Progression : un <input type="range"> est accessible au clavier (flèches) */}
      <div className="lecteur__progression">
        <input
          type="range"
          min="0"
          max={Math.max(1, Math.floor(temps.duree))}
          value={Math.floor(temps.actuel)}
          style={{ '--progres': `${temps.duree ? Math.min(100, (temps.actuel / temps.duree) * 100) : 0}%` }}
          onChange={(e) => chercher(Number(e.target.value))}
          disabled={!temps.duree}
          aria-label={t('lecteur.progression')}
          aria-valuetext={`${minutes(temps.actuel)} / ${minutes(temps.duree)}`}
        />
        <div className="lecteur__temps chiffres" aria-hidden="true">
          <span>{minutes(temps.actuel)}</span>
          <span>{minutes(temps.duree)}</span>
        </div>
      </div>

      {/* Commandes, sur une ligne : aléatoire, précédent, lecture / pause, suivant, son */}
      <div className="lecteur__commandes">
        {/* Lecture aléatoire : bouton « interrupteur » (aria-pressed dit s'il est actif) */}
        <button
          type="button"
          className="lecteur__bouton"
          onClick={basculerAleatoire}
          aria-pressed={aleatoire}
          aria-label={t('lecteur.aleatoire')}
          title={t(aleatoire ? 'lecteur.aleatoireActif' : 'lecteur.aleatoire')}
        >
          <Icone nom="aleatoire" />
        </button>
        {/* Précédent, lecture, suivant : un groupe, au centre de la ligne sur mobile */}
        <span className="lecteur__transport">
          <button type="button" className="lecteur__bouton" onClick={precedent} disabled={index === 0 && etat === 'indisponible'} aria-label={t('lecteur.precedent')}>
            <Icone nom="precedent" taille={22} />
          </button>
          <button
            type="button"
            className="lecteur__bouton lecteur__bouton--principal"
            onClick={basculer}
            disabled={!['lecture', 'pause', 'chargement'].includes(etat)}
            aria-label={enLecture ? t('lecteur.pause') : t('lecteur.lecture')}
          >
            <Icone nom={enLecture ? 'pause' : 'lecture'} taille={24} />
          </button>
          <button type="button" className="lecteur__bouton" onClick={suivant} disabled={index >= file.length - 1} aria-label={t('lecteur.suivant')}>
            <Icone nom="suivant" taille={22} />
          </button>
        </span>

        {/* Son : le bouton le coupe ou le remet (partout). Le curseur de niveau est
            masqué au toucher : iOS ne permet pas de le régler depuis une page web. */}
        <button type="button" className="lecteur__bouton lecteur__son" onClick={basculerSon} aria-pressed={muet} aria-label={t('lecteur.couperSon')} title={t(muet ? 'lecteur.remettreSon' : 'lecteur.couperSon')}>
          <Icone nom={muet ? 'muet' : 'son'} />
        </button>
        <input
          type="range"
          className="lecteur__volume"
          min="0"
          max="100"
          value={muet ? 0 : volume}
          style={{ '--progres': `${muet ? 0 : volume}%` }}
          onChange={(e) => changerVolume(Number(e.target.value))}
          aria-label={t('lecteur.volume')}
        />
      </div>

      {fileAffichee && (
        <ol className="lecteur__file" hidden={!fileOuverte}>
          {file.map((m, i) => (
            <LigneFile
              key={m.cleFile}
              morceau={m}
              numero={i + 1}
              active={i === index}
              pochette={pochetteDe.get(m.disqueId)}
              choisir={() => choisir(i)}
              retirer={() => retirerDeLaFile(i)}
            />
          ))}
        </ol>
      )}
    </aside>
  )
}
