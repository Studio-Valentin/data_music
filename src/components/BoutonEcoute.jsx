// =============================================================
// BoutonEcoute.jsx — Le gros bouton ▶ centré sur une pochette.
//
// Deux usages :
//   <BoutonEcoute disque={disque} />            → écoute tout le disque
//   <BoutonEcoute morceaux={liste} titre="…" playlistId="…" /> → écoute une playlist
//
// Il montre où en est la lecture lancée d'ici :
//   - il tourne pendant la recherche et le chargement de la vidéo ;
//   - « pause » avec des barres qui dansent pendant la lecture ;
//   - « lecture » quand elle est en pause.
// Les premiers morceaux sans vidéo sont passés, pour que la musique démarre.
//
// Pour un disque venu de Discogs, la carte ne connaît que son résumé (pas
// ses pistes) : on charge sa fiche au moment du clic.
// =============================================================
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLecteur } from '../context/LecteurContext'
import { getDisque } from '../services/catalogue'
import { morceauxDuDisque } from '../utils/morceaux'
import { signalerErreur } from '../utils/signaler'
import Egaliseur from './Egaliseur'
import Icone from './Icone'

const SAUTS_MAX = 10 // morceaux sans vidéo passés au plus, au lancement

export default function BoutonEcoute({ disque, morceaux, titre, playlistId }) {
  const { t } = useTranslation()
  const lecteur = useLecteur()
  const [attente, setAttente] = useState(false)
  const nom = titre ?? disque?.title
  const courant = lecteur.morceauCourant
  // Est-ce MA pochette qui joue ? Une playlist : la file vient d'elle.
  // Un disque : son morceau joue, hors d'une playlist.
  const enCours = Boolean(courant) && (disque ? courant.disqueId === disque.id && !courant.playlistId : courant.playlistId === playlistId)
  const joue = enCours && lecteur.etat === 'lecture'
  const charge = attente || (enCours && ['recherche', 'chargement'].includes(lecteur.etat))

  if (morceaux && morceaux.length === 0) return null // playlist vide : rien à écouter

  async function ecouter() {
    // Déjà lancé d'ici : pause ou reprise (sauf s'il n'y a rien à jouer : on relance)
    if (enCours && !['indisponible', 'erreur'].includes(lecteur.etat)) return lecteur.basculer()
    if (morceaux) return lecteur.lire(morceaux, undefined, { playlistId, sauter: SAUTS_MAX })
    setAttente(true)
    try {
      const fiche = disque.tracklist ? disque : await getDisque(disque.id)
      const pistes = fiche ? morceauxDuDisque(fiche) : []
      if (pistes.length) lecteur.lire(pistes, undefined, { sauter: SAUTS_MAX })
      else signalerErreur('lecteur.etats.aucuneVideo')
    } catch (err) {
      signalerErreur(err.message)
    } finally {
      setAttente(false)
    }
  }

  return (
    <button
      type="button"
      className={`bouton-ecoute ${enCours ? 'bouton-ecoute--actif' : ''} ${joue ? 'bouton-ecoute--joue' : ''}`}
      onClick={ecouter}
      disabled={attente}
      aria-busy={charge}
      aria-label={joue ? t('lecteur.pauseTitre', { titre: nom }) : t('lecteur.ecouterTitre', { titre: nom })}
    >
      {charge ? (
        <span className="bouton-ecoute__attente" aria-hidden="true" />
      ) : (
        <Icone nom={joue ? 'pause' : 'lecture'} taille={30} />
      )}
      {joue && <Egaliseur actif />}
    </button>
  )
}
