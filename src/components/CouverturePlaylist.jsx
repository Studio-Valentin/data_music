// =============================================================
// CouverturePlaylist.jsx — Visuel carré d'une playlist.
//
// - 4 disques différents ou plus : mosaïque 2 × 2 des pochettes des
//   4 premiers disques de la playlist ;
// - 1 à 3 disques : la pochette du premier disque, en grand ;
// - aucun disque (ex. morceaux rekordbox non reliés à un vinyle) : une
//   « pochette » aux couleurs de la playlist, avec ses initiales.
//
// Les pochettes Discogs sont affichées depuis Discogs. Un disque sans image
// (ou une image qui ne se charge pas) garde sa pochette générée : deux
// couleurs tirées de son identifiant.
// =============================================================
import { useState } from 'react'
import { getDisques } from '../services/catalogue'
import useChargement from '../hooks/useChargement'
import { degradeDepuis, initialesDe } from '../utils/visuel'

// Mémoire des fiches déjà demandées, partagée par toutes les couvertures :
// la page « Mes playlists » n'interroge le serveur qu'une fois par disque.
const memoire = new Map() // id → Promise<disque | null>
function pochettes(ids) {
  const manquants = ids.filter((id) => !memoire.has(id))
  if (manquants.length) {
    const lot = getDisques(manquants)
    for (const id of manquants) {
      const promesse = lot
        .then((disques) => disques.find((d) => d.id === id) ?? null)
        .catch(() => {
          memoire.delete(id) // une erreur n'est pas gardée : on réessaiera
          return null
        })
      memoire.set(id, promesse)
    }
  }
  return Promise.all(ids.map((id) => memoire.get(id)))
}

// Une case : la vraie pochette si on l'a, sinon la pochette générée.
// "grande" : la pochette occupe toute la couverture → image en grand format
// (la miniature de Discogs ne fait que 150 px).
function Case({ id, disque, initiales, grande }) {
  const [cassee, setCassee] = useState(false)
  const image = grande ? disque?.image || disque?.thumb : disque?.thumb || disque?.image
  return (
    <span className="couverture__case" style={{ background: degradeDepuis(id) }}>
      {image && !cassee ? (
        <img src={image} alt="" loading="lazy" decoding="async" onError={() => setCassee(true)} />
      ) : (
        initiales && <span className="couverture__initiales">{initialesDe(disque?.title ?? '')}</span>
      )}
    </span>
  )
}

export default function CouverturePlaylist({ playlist, taille = 'moyenne' }) {
  // Les identifiants de disques, sans doublon, dans l'ordre de la playlist
  const ids = [...new Set(playlist.morceaux.map((m) => m.disqueId).filter(Boolean))].slice(0, 4)
  const { donnees } = useChargement(() => (ids.length ? pochettes(ids) : Promise.resolve([])), [ids.join(',')])
  const disqueDe = (i) => donnees?.[i] ?? null

  if (ids.length === 0) {
    return (
      <span className={`couverture couverture--${taille}`} style={{ background: degradeDepuis(playlist.id) }} aria-hidden="true">
        <span className="couverture__initiales">{initialesDe(playlist.nom)}</span>
      </span>
    )
  }
  if (ids.length < 4) {
    return (
      <span className={`couverture couverture--${taille} couverture--unique`} aria-hidden="true">
        <Case id={ids[0]} disque={disqueDe(0)} initiales grande />
      </span>
    )
  }
  return (
    <span className={`couverture couverture--${taille} couverture--mosaique`} aria-hidden="true">
      {ids.map((id, i) => (
        <Case key={id} id={id} disque={disqueDe(i)} grande={taille === 'grande'} />
      ))}
    </span>
  )
}
