// =============================================================
// Collaborateurs.jsx — Les membres qui complètent une playlist avec son auteur.
//
// - L'AUTEUR voit la liste, retire un collaborateur (✕) et en invite un
//   nouveau parmi SES ABONNÉS (ils ont déjà choisi de le suivre).
// - Un COLLABORATEUR voit la liste et peut quitter la playlist.
// - Les autres voient seulement qui y participe.
// =============================================================
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import { useConfirmation } from '../context/ConfirmationContext'
import { usePlaylists } from '../context/PlaylistsContext'
import { getAbonnes } from '../services/social'
import Icone from './Icone'

export default function Collaborateurs({ playlist, estProprietaire, estCollaborateur }) {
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

  // Ni auteur, ni collaborateur, et personne d'invité : rien à montrer
  if (!estProprietaire && liste.length === 0) return null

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

      {/* Inviter : un username est nécessaire pour avoir des abonnés */}
      {estProprietaire && utilisateur?.username && abonnes === null && (
        <button type="button" className="btn btn--petit" onClick={ouvrirInvitation}>
          ＋ {t('playlist.collaborateurs.inviter')}
        </button>
      )}
      {estProprietaire && abonnes !== null && (
        <form className="collaborateurs__invitation" onSubmit={inviter}>
          {abonnes.length === 0 ? (
            <p className="note-bas">{t('playlist.collaborateurs.aucunAbonne')}</p>
          ) : (
            <label className="champ">
              <span>{t('playlist.collaborateurs.choisir')}</span>
              <select value={choix} onChange={(e) => setChoix(e.target.value)}>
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
