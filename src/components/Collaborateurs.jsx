// =============================================================
// Collaborateurs.jsx — Les membres qui complètent une playlist avec son auteur.
//
// - L'AUTEUR voit les collaborateurs et les invitations en attente. Une
//   croix retire un collaborateur (avec confirmation) ou annule une
//   invitation. « Inviter un collaborateur » est dans le menu ⋯ de la page :
//   il ouvre la fenêtre d'invitation (InviterCollaborateur) par la référence
//   (ref) de ce composant : refCollaborateurs.current.inviter().
// - Un COLLABORATEUR voit la liste et peut quitter la playlist.
// - Les autres voient seulement qui y participe (jamais les invitations).
// =============================================================
import { useImperativeHandle, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import { useConfirmation } from '../context/ConfirmationContext'
import { usePlaylists } from '../context/PlaylistsContext'
import { signalerErreur, signalerSucces } from '../utils/signaler'
import Icone from './Icone'
import InviterCollaborateur from './InviterCollaborateur'

export default function Collaborateurs({ ref, playlist, estProprietaire, estCollaborateur }) {
  const { t } = useTranslation()
  const confirmer = useConfirmation()
  const navigate = useNavigate()
  const { utilisateur } = useAuth()
  const { retirerCollaborateur } = usePlaylists()
  const [invitation, setInvitation] = useState(false) // fenêtre d'invitation ouverte ?
  const liste = playlist.collaborateurs ?? []
  const enAttente = estProprietaire ? (playlist.invitations ?? []) : []

  // La page ouvre la fenêtre d'invitation (menu ⋯).
  // (React 19 : `ref` est une prop comme une autre.)
  useImperativeHandle(ref, () => ({ inviter: () => setInvitation(true) }))

  async function retirer(username) {
    if (!(await confirmer({ titre: t('playlist.collaborateurs.confirmerRetrait', { username }), action: t('commun.retirer'), danger: true }))) return
    try {
      await retirerCollaborateur(playlist.id, username)
      signalerSucces('playlist.collaborateurs.retire', { username })
    } catch (err) {
      signalerErreur(err.message)
    }
  }

  // Annuler une invitation : rien n'a encore été partagé, pas de confirmation
  async function annuler(username) {
    try {
      await retirerCollaborateur(playlist.id, username)
    } catch (err) {
      signalerErreur(err.message)
    }
  }

  async function quitter() {
    if (!(await confirmer({ titre: t('playlist.collaborateurs.confirmerDepart', { nom: playlist.nom }), action: t('commun.quitter'), danger: true }))) return
    try {
      await retirerCollaborateur(playlist.id, utilisateur.username)
      navigate('/playlists')
    } catch (err) {
      signalerErreur(err.message)
    }
  }

  const fenetre = estProprietaire && <InviterCollaborateur playlist={playlist} ouverte={invitation} onFermer={() => setInvitation(false)} />

  // Personne d'invité : rien à montrer (l'invitation se lance depuis le menu ⋯)
  if (liste.length === 0 && enAttente.length === 0) return fenetre || null

  return (
    <div className="collaborateurs">
      <p className="collaborateurs__titre">{t('playlist.collaborateurs.titre')}</p>
      <ul className="collaborateurs__liste">
        {liste.map((c) => (
          <li key={c.username} className="collaborateurs__membre">
            <Link to={`/u/${c.username}`}>@{c.username}</Link>
            {estProprietaire && (
              <button type="button" className="collaborateurs__retirer" onClick={() => retirer(c.username)} aria-label={t('playlist.collaborateurs.retirer', { username: c.username })}>
                <Icone nom="fermer" taille={16} />
              </button>
            )}
          </li>
        ))}
        {/* Invitations en attente (l'auteur seulement) : en pointillés */}
        {enAttente.map((c) => (
          <li key={c.username} className="collaborateurs__membre collaborateurs__membre--attente">
            <Link to={`/u/${c.username}`}>@{c.username}</Link>
            <span className="collaborateurs__statut">{t('playlist.collaborateurs.enAttente')}</span>
            <button type="button" className="collaborateurs__retirer" onClick={() => annuler(c.username)} aria-label={t('playlist.collaborateurs.annulerInvitation', { username: c.username })}>
              <Icone nom="fermer" taille={16} />
            </button>
          </li>
        ))}
      </ul>

      {estCollaborateur && (
        <button type="button" className="btn btn--petit" onClick={quitter}>
          {t('playlist.collaborateurs.quitter')}
        </button>
      )}
      {fenetre}
    </div>
  )
}
