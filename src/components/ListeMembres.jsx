// =============================================================
// ListeMembres.jsx — Une liste de membres : photo, @username, privé 🔒,
// et une action à droite (bouton d'abonnement, Accepter / Refuser…).
// onChoisir (facultatif) : appelée quand on ouvre le profil d'un membre
// (ex. pour fermer la fenêtre qui contient la liste).
// =============================================================
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import Avatar from './Avatar'
import Icone from './Icone'

export default function ListeMembres({ membres, action, vide, onChoisir }) {
  const { t } = useTranslation()
  if (membres.length === 0) return <p className="note-bas">{vide ?? t('social.listeVide')}</p>
  return (
    <ul className="liste-membres">
      {membres.map((m) => (
        <li key={m.username}>
          <Link to={`/u/${m.username}`} className="liste-membres__lien" onClick={onChoisir}>
            <Avatar utilisateur={m} taille="moyenne" />
            <span>
              @{m.username}
              {!m.estPublic && <span className="liste-membres__prive"> · <Icone nom="prive" taille={14} /> {t('social.prive')}</span>}
            </span>
          </Link>
          {action?.(m)}
        </li>
      ))}
    </ul>
  )
}
