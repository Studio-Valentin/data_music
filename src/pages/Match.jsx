// =============================================================
// Match.jsx — Page "Match" (contenu provisoire à compléter).
// =============================================================
import { useTranslation } from 'react-i18next'
import useApparition from '../animations/useApparition'

export default function Match() {
  const { t } = useTranslation()
  const conteneur = useApparition()

  return (
    <section ref={conteneur} className="page">
      <h1 data-anim>{t('match.title')}</h1>
      <p data-anim>{t('match.intro')}</p>
    </section>
  )
}
