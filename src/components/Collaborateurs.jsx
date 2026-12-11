// =============================================================
// Collaborateurs.jsx — Les membres qui complètent une playlist avec son auteur.
//
// - L'AUTEUR voit la liste, retire un collaborateur (croix) et en invite un
//   nouveau parmi SES ABONNÉS (ils ont déjà choisi de le suivre).
//   « Inviter un collaborateur » est dans le menu ⋯ de la page : elle
//   ouvre le formulaire par la référence (ref) de ce composant :
//   refCollaborateurs.current.inviter().
// - Un COLLABORATEUR voit la liste et peut quitter la playlist.
// - Les autres voient seulement qui y participe.
// =============================================================
import { useImperativeHandle, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import { useConfirmation } from '../context/ConfirmationContext'
import { usePlaylists } from '../context/PlaylistsContext'
import { getAbonnes } from '../services/social'
import Icone from './Icone'

export default function Collaborateurs({ ref, playlist, estProprietaire, estCollaborateur }) {
  const { t } = useTranslation()
  const confirmer = useConfirmation()
  const navigate = useNavigate()
  const { utilisateur } = useAuth()
  const { ajouterCollaborateur, retirerCollaborateur } = usePlaylists()
  const [abonnes, setAbonnes] = useState(null) // null = formulaire d'invitation fermé
  const [choix, setChoix] = useState('')
  const [message, setMessage] = useState(null) // { type, texte }
  const liste = playlist.collaborateurs ?? []
  const signaler = (type, cle, options) => setMessage({ type, texte: t(cle, options) })

  // La page peut ouvrir le formulaire d'invitation (menu ⋯).
  // (React 19 : `ref` est une prop comme une autre.)
  useImperativeHandle(ref, () => ({ inviter: ouvrirInvitation }))

  // Personne d'invité et pas de formulaire ouvert : rien à montrer
  // (l'invitation se lance depuis le menu ⋯).
  if (liste.length === 0 && abonnes === null && !message) return null

  async function ouvrirInvitation() {
    setMessage(null)
    try {
      // Mes abonnés (acceptés), moins ceux déjà invités
      const deja = new Set(liste.map((c) => c.username))
      const tous = await getAbonnes(utilisateur.username)
      setAbonnes(tous.filter((m) => !deja.has(m.username)))
      setChoix('')
    } catch (err) {
      signaler('erreur', err.message)
    }
  }

  async function inviter(e) {
    e.preventDefault()
    if (!choix) return
    try {
      await ajouterCollaborateur(playlist.id, choix)
      setAbonnes(null)
      signaler('succes', 'playlist.collaborateurs.invite', { username: choix })
    } catch (err) {
      signaler('erreur', err.message)
    }
  }

  async function retirer(username) {
    if (!(await confirmer({ titre: t('playlist.collaborateurs.confirmerRetrait', { username }), action: t('commun.retirer'), danger: true }))) return
    try {
      await retirerCollaborateur(playlist.id, username)
      signaler('succes', 'playlist.collaborateurs.retire', { username })
    } catch (err) {
      signaler('erreur', err.message)
    }
  }

  async function quitter() {
    if (!(await confirmer({ titre: t('playlist.collaborateurs.confirmerDepart', { nom: playlist.nom }), action: t('commun.quitter'), danger: true }))) return
    try {
      await retirerCollaborateur(playlist.id, utilisateur.username)
      navigate('/playlists')
    } catch (err) {
      signaler('erreur', err.message)
    }
  }

  return (
    <div className="collaborateurs">
      <p className="collaborateurs__titre">
        {t('playlist.collaborateurs.titre')}
        {liste.length === 0 && <span className="note-bas"> — {t('playlist.collaborateurs.aucun')}</span>}
      </p>
      {liste.length > 0 && (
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
        </ul>
      )}

      {estProprietaire && abonnes !== null && (
        <form className="collaborateurs__invitation" onSubmit={inviter}>
          {abonnes.length === 0 ? (
            <p className="note-bas">{t('playlist.collaborateurs.aucunAbonne')}</p>
          ) : (
            <label className="champ">
              <span>{t('playlist.collaborateurs.choisir')}</span>
              {/* eslint-disable-next-line jsx-a11y/no-autofocus -- ouvert à la demande depuis le menu ⋯ */}
              <select autoFocus value={choix} onChange={(e) => setChoix(e.target.value)}>
                <option value="">—</option>
                {abonnes.map((m) => (
                  <option key={m.username} value={m.username}>
                    @{m.username}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="collaborateurs__boutons">
            {abonnes.length > 0 && (
              <button type="submit" className="btn btn--petit btn--plein" disabled={!choix}>
                {t('playlist.collaborateurs.inviter')}
              </button>
            )}
            <button type="button" className="btn btn--petit btn--lien" onClick={() => setAbonnes(null)}>
              {t('commun.annuler')}
            </button>
          </div>
          <p className="note-bas">{t('playlist.collaborateurs.explication')}</p>
        </form>
      )}

      {estCollaborateur && (
        <button type="button" className="btn btn--petit" onClick={quitter}>
          {t('playlist.collaborateurs.quitter')}
        </button>
      )}

      {message && (
        <p className={`message message--${message.type}`} role={message.type === 'erreur' ? 'alert' : 'status'}>
          {message.texte}
        </p>
      )}
    </div>
  )
}
