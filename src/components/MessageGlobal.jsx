// =============================================================
// MessageGlobal.jsx — Message d'erreur affiché en haut de l'écran quand une
// action n'a pas pu être enregistrée (voir utils/signaler.js).
// =============================================================
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

const DUREE = 6000

export default function MessageGlobal() {
  const { t } = useTranslation()
  const [message, setMessage] = useState(null) // { cle }

  useEffect(() => {
    const recevoir = (e) => setMessage({ cle: e.detail })
    window.addEventListener('moodio:message', recevoir)
    return () => window.removeEventListener('moodio:message', recevoir)
  }, [])

  // Disparaît tout seul (le minuteur repart à chaque nouveau message).
  useEffect(() => {
    if (!message) return
    const minuteur = setTimeout(() => setMessage(null), DUREE)
    return () => clearTimeout(minuteur)
  }, [message])

  return (
    <div className="message-global" role="alert">
      {message && <p className="message message--erreur">{t(message.cle, { defaultValue: t('auth.erreurs.inconnue') })}</p>}
    </div>
  )
}
