// =============================================================
// GrilleDisques.jsx — Affiche une liste de disques en grille.
// "rendreExtra" est une fonction optionnelle qui ajoute du contenu
// sous chaque carte (ex. étoiles de notation dans le profil).
// =============================================================
import { useTranslation } from 'react-i18next'
import CarteDisque from './CarteDisque'

export default function GrilleDisques({ disques, rendreExtra, messageVide }) {
  const { t } = useTranslation()

  if (disques.length === 0) {
    return <p className="etat-vide">{messageVide ?? t('commun.aucunResultat')}</p>
  }

  return (
    <div className="grille">
      {disques.map((d) => (
        <CarteDisque key={d.id} disque={d}>
          {rendreExtra?.(d)}
        </CarteDisque>
      ))}
    </div>
  )
}
