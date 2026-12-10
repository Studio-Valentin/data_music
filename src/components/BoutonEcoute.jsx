// =============================================================
// BoutonEcoute.jsx — Le gros bouton ▶ centré sur une pochette.
//
// Deux usages :
//   <BoutonEcoute disque={disque} />            → écoute tout le disque
//   <BoutonEcoute morceaux={liste} titre="…" playlistId="…" /> → écoute une playlist
//
// Pour un disque venu de Discogs, la carte ne connaît que son résumé (pas
// ses pistes) : on charge sa fiche au moment du clic.
// Si c'est déjà lui qui joue, le bouton devient ⏸ (pause / reprise).
// =============================================================
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLecteur } from '../context/LecteurContext'
import { getDisque } from '../services/catalogue'
import { morceauxDuDisque } from '../utils/morceaux'
import { signalerErreur } from '../utils/signaler'

export default function BoutonEcoute({ disque, morceaux, titre, playlistId }) {
  const { t } = useTranslation()
  const lecteur = useLecteur()
  const [attente, setAttente] = useState(false)
  const nom = titre ?? disque?.title
  const courant = lecteur.morceauCourant
  // Ce disque (ou cette liste) est-il celui qui joue en ce moment ?
  const enCours = Boolean(courant) && (disque ? courant.disqueId === disque.id : morceaux?.some((m) => m.id === courant.id))
  const joue = enCours && lecteur.etat === 'lecture'

  if (morceaux && morceaux.length === 0) return null // playlist vide : rien à écouter

  async function ecouter() {
    if (enCours) return lecteur.basculer()
    if (morceaux) return lecteur.lire(morceaux, undefined, { playlistId })
    setAttente(true)
    try {
      const fiche = disque.tracklist ? disque : await getDisque(disque.id)
      const pistes = fiche ? morceauxDuDisque(fiche) : []
      if (pistes.length) lecteur.lire(pistes)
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
      className={`bouton-ecoute ${enCours ? 'bouton-ecoute--actif' : ''} ${joue ? 'bouton-ecoute--pause' : ''}`}
      onClick={ecouter}
      disabled={attente}
      aria-label={joue ? t('lecteur.pauseTitre', { titre: nom }) : t('lecteur.ecouterTitre', { titre: nom })}
    >
      <span aria-hidden="true">{attente ? '…' : joue ? '⏸' : '▶'}</span>
    </button>
  )
}
