// =============================================================
// ServeurInjoignable.jsx — Affiché quand le serveur ne répond pas
// (panne, redémarrage, pas de réseau), avec un bouton pour réessayer.
// =============================================================
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'

export default function ServeurInjoignable() {
  const { t } = useTranslation()
  const { reessayer } = useAuth()
  const [envoi, setEnvoi] = useState(false)

  async function cliquer() {
    setEnvoi(true)
    await reessayer()
    setEnvoi(false)
  }

  return (
    <div className="etat-vide" role="alert">
      <p>{t('erreurs.injoignable')}</p>
      <button type="button" className="btn" disabled={envoi} onClick={cliquer}>
        {t('erreurs.reessayer')}
      </button>
    </div>
  )
}
