// =============================================================
// ListeMembres.jsx — Une liste de membres : photo, @username et une action
// à droite (bouton Suivre, Accepter / Refuser, Inviter…).
//
// Une ligne = photo, nom et action sur UNE SEULE ligne, même sur mobile :
// si la place manque, le nom est coupé (« @un_tres_long_n… ») et l'action
// garde toute sa largeur. Un profil privé est signalé par un petit cadenas
// sur la photo (voir Avatar.jsx).
// onChoisir (facultatif) : appelée quand on ouvre le profil d'un membre
// (ex. pour fermer la fenêtre qui contient la liste).
// =============================================================
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import Avatar from './Avatar'

export default function ListeMembres({ membres, action, vide, onChoisir }) {
  const { t } = useTranslation()
  if (membres.length === 0) return <p className="note-bas">{vide ?? t('social.listeVide')}</p>
  return (
    <ul className="liste-membres">
      {membres.map((m) => (
        <li key={m.username}>
          <Link to={`/u/${m.username}`} className="liste-membres__lien" onClick={onChoisir} title={`@${m.username}`}>
            <Avatar utilisateur={m} taille="moyenne" prive={!m.estPublic} />
            <span className="liste-membres__nom">@{m.username}</span>
          </Link>
          {action && <span className="liste-membres__action">{action(m)}</span>}
        </li>
      ))}
    </ul>
  )
}
