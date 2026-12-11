// =============================================================
// PastilleEnchainement.jsx — Qualité du passage vers le morceau suivant
// (smart playlist) : Parfait, Bon ou Difficile.
//
// Une icône + un mot, jamais la couleur seule : vert « ✓ Parfait »,
// gris « › Bon », rouge « ⚠ Difficile ». Le calcul est dans
// utils/enchainement.js (BPM proches, tonalités voisines sur la roue).
// =============================================================
import { useTranslation } from 'react-i18next'
import Icone from './Icone'

const ICONES = { parfait: 'valider', bon: 'droite', difficile: 'alerte' }

export default function PastilleEnchainement({ qualite }) {
  const { t } = useTranslation()
  if (!qualite) return null
  return (
    <span className={`enchainement enchainement--${qualite}`} title={t('playlist.smart.versLeSuivant', { qualite: t(`playlist.smart.pastilles.${qualite}`) })}>
      <Icone nom={ICONES[qualite]} taille={12} />
      {t(`playlist.smart.pastilles.${qualite}`)}
    </span>
  )
}
