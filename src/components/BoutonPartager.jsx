// =============================================================
// BoutonPartager.jsx — Icône « partager » d'un morceau.
//
// Sur téléphone : la fenêtre de partage du système (Messages, WhatsApp…).
// Sur ordinateur : le lien est copié, et un message « Lien copié » s'affiche
// en haut de l'écran. Le lien choisi est décrit dans utils/partage.js.
// Ouvert à tous, visiteurs compris : le lien mène à une page publique.
//
// Props : morceau, playlistId (la playlist affichée, si on y est),
//         className (aspect du bouton selon l'endroit), taille de l'icône.
// =============================================================
import { useTranslation } from 'react-i18next'
import { lienMorceau, partagerMorceau } from '../utils/partage'
import Icone from './Icone'

export default function BoutonPartager({ morceau, playlistId, className = 'bouton-partager', taille = 18 }) {
  const { t } = useTranslation()
  if (!lienMorceau(morceau, playlistId)) return null
  return (
    <button
      type="button"
      className={className}
      onClick={() => partagerMorceau(morceau, playlistId)}
      aria-label={t('partage.morceau', { titre: morceau.titre })}
      title={t('partage.morceauCourt')}
    >
      <Icone nom="partager" taille={taille} />
    </button>
  )
}
