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
//   - barre de progression, précédent / lecture / suivant, aléatoire, son
//   - la file d'attente (dépliable)
//   - si aucune vidéo : message + « Proposer une vidéo »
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
import usePlaylistModifiable from '../hooks/usePlaylistModifiable'
import Egaliseur from './Egaliseur'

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

// Une ligne de la file : le titre, puis +, puis la corbeille (si je peux
// supprimer ce morceau de sa playlist) ou, sinon, la croix (retirer de la file).
function LigneFile({ morceau: m, numero, active, choisir, retirer }) {
  const { t } = useTranslation()
  const playlist = usePlaylistModifiable(m)
  return (
    <li className={active ? 'lecteur__file-ligne lecteur__file-ligne--active' : 'lecteur__file-ligne'} aria-current={active ? 'true' : undefined}>
      <button type="button" className="lecteur__file-choix" onClick={choisir}>
        <span className="lecteur__file-num">{numero}</span>
        <span>
          {m.titre} <span className="lecteur__artiste">· {m.artiste}</span>
        </span>
      </button>
      <ActionsMorceau morceau={m} />
      {!playlist && !active && (
        <button type="button" className="lecteur__bouton" onClick={retirer} aria-label={t('lecteur.retirerDeLaFile', { titre: m.titre })}>
          <Icone nom="fermer" taille={16} />
        </button>
      )}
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
      document.documentElement.style.setProperty('--hauteur-lecteur', `${element.offsetHeight + 32}px`)
    })
    observateur.observe(element)
    return () => {
      observateur.disconnect()
      document.documentElement.style.removeProperty('--hauteur-lecteur')
    }
  }, [morceauCourant])

  if (!morceauCourant) return null

  const enLecture = etat === 'lecture'
  const messages = {
    recherche: t('lecteur.etats.recherche'),
    erreur: t('lecteur.etats.erreur'),
    indisponible: t(`lecteur.etats.${cause ?? 'aucuneVideo'}`),
  }

  return (
    <aside ref={racine} className="lecteur" aria-label={t('lecteur.titre')}>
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
            {morceauCourant.disqueId && (
              <>
                {' · '}
                <Link to={`/disque/${morceauCourant.disqueId}`}>{morceauCourant.disqueTitre}</Link>
              </>
            )}
          </span>
        </div>
      </div>

      {/* Outils : + (ajouter à une playlist), corbeille, file d'attente, fermer */}
      <div className="lecteur__outils">
        <ActionsMorceau key={morceauCourant.cleFile} morceau={morceauCourant} />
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
        <button type="button" className="lecteur__bouton" onClick={fermer} aria-label={t('lecteur.fermer')} title={t('lecteur.fermer')}>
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

      {/* Transport : précédent, lecture / pause, suivant */}
      <div className="lecteur__transport">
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
      </div>

      {/* Réglages : lecture aléatoire et son */}
      <div className="lecteur__reglages">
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

        {/* Son : le bouton le coupe ou le remet (partout). Le curseur de niveau est
            masqué au toucher : iOS ne permet pas de le régler depuis une page web. */}
        <button type="button" className="lecteur__bouton" onClick={basculerSon} aria-pressed={muet} aria-label={t('lecteur.couperSon')} title={t(muet ? 'lecteur.remettreSon' : 'lecteur.couperSon')}>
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
            <LigneFile key={m.cleFile} morceau={m} numero={i + 1} active={i === index} choisir={() => choisir(i)} retirer={() => retirerDeLaFile(i)} />
          ))}
        </ol>
      )}
    </aside>
  )
}
