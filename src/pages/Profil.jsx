// =============================================================
// Profil.jsx — Page "Profil" (contenu provisoire à compléter).
// =============================================================
import { useTranslation } from 'react-i18next'
import useApparition from '../animations/useApparition'

export default function Profil() {
  const { t } = useTranslation()
  // Référence vers la section, utilisée pour l'animation d'entrée GSAP
  const conteneur = useApparition()

  return (
    <section ref={conteneur} className="page">
      {/* data-anim : cet élément participera à l'animation d'apparition */}
      <h1 data-anim>{t('profil.title')}</h1>
      <p data-anim>{t('profil.intro')}</p>
    </section>
  )
}
