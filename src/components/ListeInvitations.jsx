// =============================================================
// ListeInvitations.jsx — Les playlists auxquelles on m'invite à collaborer.
//
// Une ligne par invitation : couverture, nom de la playlist (lien pour la
// regarder avant de répondre), auteur et nombre de morceaux, puis
// « Accepter » et « Refuser ». Comme ListeMembres : tout sur une ligne, le
// nom se coupe (« … ») si la place manque.
//
// Props :
//   invitations : playlists (avec auteur) renvoyées par GET /invitations
//   repondre(playlist, accepter) : appelée au clic sur Accepter / Refuser
//   onChoisir : appelée quand on ouvre une playlist (ex. fermer la fenêtre)
// =============================================================
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import CouverturePlaylist from './CouverturePlaylist'

export default function ListeInvitations({ invitations, repondre, onChoisir }) {
  const { t } = useTranslation()
  if (invitations.length === 0) return <p className="note-bas">{t('social.invitations.vide')}</p>
  return (
    <ul className="liste-invitations">
      {invitations.map((p) => (
        <li key={p.id}>
          <Link to={`/playlist/${p.id}`} className="liste-invitations__lien" onClick={onChoisir} title={p.nom}>
            <span className="liste-invitations__couverture">
              <CouverturePlaylist playlist={p} taille="petite" />
            </span>
            <span className="liste-invitations__textes">
              <span className="liste-invitations__nom">{p.nom}</span>
              <span className="liste-invitations__meta">
                @{p.auteur.username} · {t('playlists.nbMorceaux', { count: p.morceaux.length })}
              </span>
            </span>
          </Link>
          <span className="liste-membres__actions">
            <button type="button" className="btn btn--petit btn--plein" onClick={() => repondre(p, true)}>
              {t('social.demandes.accepter')}
            </button>
            <button type="button" className="btn btn--petit" onClick={() => repondre(p, false)}>
              {t('social.demandes.refuser')}
            </button>
          </span>
        </li>
      ))}
    </ul>
  )
}
