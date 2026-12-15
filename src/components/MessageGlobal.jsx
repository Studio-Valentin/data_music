// =============================================================
// MessageGlobal.jsx — Message bref affiché en haut de l'écran (voir
// utils/signaler.js) :
//   - erreur : une action n'a pas pu être enregistrée ;
//   - succès : une action sans autre retour visible a réussi (« Lien copié »).
// Deux zones « live » toujours présentes : les lecteurs d'écran annoncent
// l'erreur tout de suite (alert) et le succès poliment (status).
// =============================================================
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

const DUREE = { erreur: 6000, succes: 3000 }

export default function MessageGlobal() {
  const { t } = useTranslation()
  const [message, setMessage] = useState(null) // { cle, type }

  useEffect(() => {
    // Ancien format : une simple clé (= une erreur) ; nouveau : { cle, type }
    const recevoir = (e) => setMessage(typeof e.detail === 'string' ? { cle: e.detail, type: 'erreur' } : e.detail)
    window.addEventListener('moodio:message', recevoir)
    return () => window.removeEventListener('moodio:message', recevoir)
  }, [])

  // Disparaît tout seul (le minuteur repart à chaque nouveau message).
  useEffect(() => {
    if (!message) return
    const minuteur = setTimeout(() => setMessage(null), DUREE[message.type] ?? DUREE.erreur)
    return () => clearTimeout(minuteur)
  }, [message])

  const texte = message && t(message.cle, { ...message.options, defaultValue: t('auth.erreurs.inconnue') })
  return (
    <div className="message-global">
      <div role="alert">{message?.type === 'erreur' && <p className="message message--erreur">{texte}</p>}</div>
      <div role="status">{message?.type === 'succes' && <p className="message message--succes">{texte}</p>}</div>
    </div>
  )
}
