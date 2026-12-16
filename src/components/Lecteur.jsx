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
//   le bas la replie. Le bouton « file » fait la même chose (clavier,
//   lecteurs d'écran), et Échap la replie.
// =============================================================
import { useEffect, useRef, useState } from 'react'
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

// Un balayage compte s'il fait au moins 40 px, plutôt vertical qu'horizontal.
const BALAYAGE_MIN = 40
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
}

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
  const racine = useRef(null)
  const depart = useRef(null) // début d'un balayage : { x, y, dansLaFile, dejaDefilee }

  // Pochettes de la file : chargées seulement quand on l'ouvre (une seule
  // demande par disque pour toute la visite, voir utils/pochettes.js).
  const idsFile = fileOuverte ? [...new Set(file.map((m) => m.disqueId).filter(Boolean))] : []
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
      document.documentElement.style.setProperty('--hauteur-lecteur', `${element.offsetHeight + 32}px`)
    })
    observateur.observe(element)
    return () => {
      observateur.disconnect()
      document.documentElement.style.removeProperty('--hauteur-lecteur')
    }
  }, [morceauCourant])

  // Un doigt posé sur le lecteur (ou la molette au-dessus de lui) ne fait
  // jamais défiler la page derrière ; il faut toucher ou faire défiler en
  // dehors du lecteur. React n'écoute « touchmove » qu'en mode passif (il ne
  // peut pas l'empêcher) : on pose nous-mêmes des écouteurs actifs.
  // Deux exceptions : la file d'attente, qui défile (sans entraîner la page,
  // voir overscroll-behavior dans composants.css), et la barre de progression
  // quand on la glisse à l'horizontale (pour se déplacer dans le morceau).
  // La vidéo YouTube (iframe) ne nous transmet pas ses touchers : elle est
  // protégée à part, par le « piège à défilement » de .lecteur__ecran.
  useEffect(() => {
    const element = racine.current
    if (!element) return
    let origine = null // où le doigt s'est posé
    const noterOrigine = (e) => (origine = { x: e.touches[0].clientX, y: e.touches[0].clientY })
    const bloquerDefilement = (e) => {
      if (!e.cancelable || e.target.closest('.lecteur__file')) return
      if (e.target.matches('input[type="range"]') && origine) {
        const dx = Math.abs(e.touches[0].clientX - origine.x)
        const dy = Math.abs(e.touches[0].clientY - origine.y)
        if (dx >= dy) return
      }
      e.preventDefault()
    }
    // Molette ou pavé tactile (ordinateur) : même règle, sauf dans la file
    const bloquerMolette = (e) => !e.target.closest('.lecteur__file') && e.preventDefault()
    element.addEventListener('touchstart', noterOrigine, { passive: true })
    element.addEventListener('touchmove', bloquerDefilement, { passive: false })
    element.addEventListener('wheel', bloquerMolette, { passive: false })
    return () => {
      element.removeEventListener('touchstart', noterOrigine)
      element.removeEventListener('touchmove', bloquerDefilement)
      element.removeEventListener('wheel', bloquerMolette)
    }
  }, [morceauCourant])

  if (!morceauCourant) return null

  // ---------- Balayages (mobile) ----------
  // On note où le doigt se pose. Dans la file déjà défilée, un geste vers le
  // bas sert à remonter la liste : il ne replie pas. Les curseurs (progression)
  // gardent leurs gestes.
  function debutGeste(e) {
    // Les fenêtres (ex. « Ajouter à une playlist ») sont hors du lecteur dans
    // la page, mais React fait remonter leurs évènements jusqu'ici : on les ignore.
    if (!racine.current?.contains(e.target)) return (depart.current = null)
    // Les champs de texte (« Proposer une vidéo ») gardent leurs gestes. La
    // barre de progression, non : le téléphone « aimante » le doigt vers elle
    // dès qu'on touche à côté, et un geste vertical n'a pas de sens pour un
    // curseur horizontal. Glisser à l'horizontale règle toujours la position.
    if (!estMobile() || e.touches.length !== 1 || e.target.closest('input:not([type="range"]), textarea')) return (depart.current = null)
    const liste = e.target.closest('.lecteur__file')
    depart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, dansLaFile: Boolean(liste), dejaDefilee: (liste?.scrollTop ?? 0) > 0 }
  }
  function finGeste(e) {
    const d = depart.current
    depart.current = null
    if (!d) return
    const dx = e.changedTouches[0].clientX - d.x
    const dy = e.changedTouches[0].clientY - d.y
    if (Math.abs(dy) < BALAYAGE_MIN || Math.abs(dy) < Math.abs(dx) * 1.5) return
    if (dy < 0 && !fileOuverte && !d.dansLaFile) setFileOuverte(true)
    if (dy > 0 && fileOuverte && !d.dejaDefilee) setFileOuverte(false)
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
      onTouchStart={debutGeste}
      onTouchEnd={finGeste}
      onKeyDown={(e) => e.key === 'Escape' && fileOuverte && racine.current?.contains(e.target) && setFileOuverte(false)}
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
          onClick={() => setFileOuverte((o) => !o)}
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

      {fileOuverte && (
        <ol className="lecteur__file">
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
