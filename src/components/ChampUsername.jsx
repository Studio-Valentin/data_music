// =============================================================
// ChampUsername.jsx — Champ "nom d'utilisateur" avec vérification en direct.
//
// Utilisé à l'inscription (page Bienvenue) et dans Mon profil.
// Props :
//   valeur, onChange : contenu du champ (géré par la page parente)
//   verification     : résultat de useVerificationUsername()
//   libelleCache     : true si un titre au-dessus dit déjà « Nom d'utilisateur »
//                      (le libellé reste lu par les lecteurs d'écran)
//
// Le message sous le champ est dans une zone "aria-live" : les lecteurs
// d'écran l'annoncent quand il change ("disponible", "déjà pris"…).
// =============================================================
import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { USERNAME_MAX } from '../services/usernames'
import Icone from './Icone'

// Icône devant le message d'état (la vérification en cours n'en a pas)
const ICONES = { ok: 'valider', erreur: 'fermer' }

export default function ChampUsername({ valeur, onChange, verification, libelleCache = false }) {
  const { t } = useTranslation()
  const idMessage = useId()

  return (
    <label className="champ">
      <span className={libelleCache ? 'visuellement-cache' : undefined}>{t('username.libelle')}</span>
      <span className="champ-username">
        <span className="champ-username__arobase" aria-hidden="true">
          @
        </span>
        <input
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck="false"
          maxLength={USERNAME_MAX + 5}
          value={valeur}
          // Les majuscules sont converties : "Digger" et "digger" sont le même nom.
          onChange={(e) => onChange(e.target.value.toLowerCase().replace(/\s/g, ''))}
          aria-invalid={verification.etat === 'erreur'}
          aria-describedby={idMessage}
        />
      </span>
      <small id={idMessage} aria-live="polite" className={`champ-username__etat champ-username__etat--${verification.etat}`}>
        {ICONES[verification.etat] && <Icone nom={ICONES[verification.etat]} taille={14} />}
        {t(verification.code)}
      </small>
    </label>
  )
}
