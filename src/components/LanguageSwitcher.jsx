// =============================================================
// LanguageSwitcher.jsx — Boutons "FR / EN" pour changer de langue.
// =============================================================
import { useTranslation } from 'react-i18next'
import { LANGUES } from '../i18n'

export default function LanguageSwitcher() {
  // i18n donne accès à la langue actuelle et permet d'en changer
  const { t, i18n } = useTranslation()

  return (
    <div className="lang-switcher" role="group" aria-label={t('nav.langue')}>
      {LANGUES.map((langue) => (
        <button
          key={langue}
          type="button"
          // aria-pressed indique aux lecteurs d'écran le bouton actif
          aria-pressed={i18n.language === langue}
          className="lang-switcher__btn"
          onClick={() => i18n.changeLanguage(langue)}
        >
          {langue.toUpperCase()}
        </button>
      ))}
    </div>
  )
}
