// =============================================================
// Formulaire.jsx — Page "Formulaire" (structure de départ).
// =============================================================
import { useTranslation } from 'react-i18next'
import useApparition from '../animations/useApparition'

export default function Formulaire() {
  const { t } = useTranslation()
  const conteneur = useApparition()

  // Fonction appelée à l'envoi du formulaire.
  // preventDefault() empêche le rechargement de la page (comportement HTML par défaut).
  function handleSubmit(event) {
    event.preventDefault()
    // TODO : traiter les données saisies
  }

  return (
    <section ref={conteneur} className="page">
      <h1 data-anim>{t('formulaire.title')}</h1>
      <p data-anim>{t('formulaire.intro')}</p>

      <form className="form" onSubmit={handleSubmit}>
        <label data-anim className="form__field">
          <span>{t('formulaire.name')}</span>
          <input type="text" name="name" autoComplete="name" />
        </label>

        <label data-anim className="form__field">
          <span>{t('formulaire.email')}</span>
          <input type="email" name="email" autoComplete="email" />
        </label>

        <button data-anim type="submit" className="btn">
          {t('formulaire.submit')}
        </button>
      </form>
    </section>
  )
}
