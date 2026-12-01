// =============================================================
// CouverturePlaylist.jsx — Visuel carré d'une playlist.
//
// Mosaïque 2 × 2 des pochettes (générées) des 4 premiers disques
// différents de la playlist. Moins de 4 disques : une seule grande
// "pochette" aux couleurs de la playlist, avec ses initiales.
// =============================================================
import { degradeDepuis, initialesDe } from '../utils/visuel'

export default function CouverturePlaylist({ playlist, taille = 'moyenne' }) {
  // Les identifiants de disques, sans doublon, dans l'ordre de la playlist
  const disques = [...new Set(playlist.morceaux.map((m) => m.disqueId).filter(Boolean))].slice(0, 4)

  if (disques.length < 4) {
    return (
      <span className={`couverture couverture--${taille}`} style={{ background: degradeDepuis(playlist.id) }} aria-hidden="true">
        <span className="couverture__initiales">{initialesDe(playlist.nom)}</span>
      </span>
    )
  }
  return (
    <span className={`couverture couverture--${taille} couverture--mosaique`} aria-hidden="true">
      {disques.map((id) => (
        <span key={id} style={{ background: degradeDepuis(id) }} />
      ))}
    </span>
  )
}
