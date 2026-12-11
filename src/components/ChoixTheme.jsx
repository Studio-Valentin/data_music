// =============================================================
// ChoixTheme.jsx — Bascule Clair / Sombre / Auto (pied de page).
//
// Ce sont de vrais boutons radio, simplement cachés à l'écran
// (.visuellement-cache) : le clavier (flèches pour changer, Tab pour
// sortir) et les lecteurs d'écran (« Thème, groupe, Clair, bouton
// radio, 1 sur 3 ») fonctionnent sans code en plus. Le style reprend
// le contrôle segmenté (.segment) de la bascule Collection / Wantlist.
// =============================================================
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CHOIX_THEME, choisirTheme, lireChoixTheme } from '../utils/theme'

export default function ChoixTheme() {
  const { t } = useTranslation()
  const [choix, setChoix] = useState(lireChoixTheme)

  function changer(nouveau) {
    setChoix(nouveau)
    choisirTheme(nouveau)
  }

  return (
    <fieldset className="choix-theme">
      <legend className="choix-theme__titre">{t('theme.titre')}</legend>
      <div className="segment segment--compact">
        {CHOIX_THEME.map((option) => (
          <label key={option} className="segment__option">
            <input
              type="radio"
              name="theme"
              value={option}
              className="visuellement-cache"
              checked={choix === option}
              onChange={() => changer(option)}
            />
            {t(`theme.${option}`)}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
