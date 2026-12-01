// =============================================================
// PiedDePage.jsx — Bas de page : mention des données de démonstration
// et de la future attribution Discogs (obligatoire avec leur API).
// =============================================================
import { useTranslation } from 'react-i18next'

export default function PiedDePage() {
  const { t } = useTranslation()
  return (
    <footer className="pied">
      <p>{t('pied.demo')}</p>
      <p className="note-bas">{t('pied.discogs')}</p>
    </footer>
  )
}
