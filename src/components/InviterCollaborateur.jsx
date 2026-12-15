// =============================================================
// InviterCollaborateur.jsx — Fenêtre « Inviter un collaborateur »
// (ouverte par l'auteur depuis le menu ⋯ de sa playlist).
//
// - Sans recherche : mes abonnés sont proposés (ils me suivent déjà).
// - Avec une recherche : mes abonnés qui correspondent, puis les membres au
//   PROFIL PUBLIC trouvés par le serveur. Un profil privé qui ne me suit pas
//   n'est pas proposé (le serveur le refuserait aussi).
// - Chaque ligne : « Inviter » ; une fois invité, « Annuler » (l'invitation
//   attend sa réponse) ; s'il a accepté, « Collabore ».
// L'invité répond depuis son profil (notification avec pastille rouge).
// =============================================================
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import { usePlaylists } from '../context/PlaylistsContext'
import { chercherMembres, getAbonnes } from '../services/social'
import useChargement from '../hooks/useChargement'
import { signalerErreur, signalerSucces } from '../utils/signaler'
import Chargement from './Chargement'
import Fenetre from './Fenetre'
import Icone from './Icone'
import ListeMembres from './ListeMembres'

const DELAI_RECHERCHE = 250 // ms sans frappe avant de demander au serveur

export default function InviterCollaborateur({ playlist, ouverte, onFermer }) {
  const { t } = useTranslation()
  const { utilisateur } = useAuth()
  const { ajouterCollaborateur, retirerCollaborateur } = usePlaylists()
  const [recherche, setRecherche] = useState('')
  const [trouves, setTrouves] = useState({ q: '', membres: [] }) // réponse du serveur pour "q"
  const [envoi, setEnvoi] = useState(null) // username en cours d'invitation / d'annulation

  // Mes abonnés : chargés à l'ouverture de la fenêtre
  const { donnees: abonnes, chargement, erreur } = useChargement(
    () => (ouverte ? getAbonnes(utilisateur.username) : Promise.resolve(null)),
    [ouverte, utilisateur.username],
  )

  // Les usernames sont en minuscules ; « @nom » est accepté aussi.
  const q = recherche.trim().toLowerCase().replace(/^@/, '')

  // Recherche sur le serveur, après une courte pause dans la frappe
  useEffect(() => {
    if (!q) return
    let annule = false
    const minuteur = setTimeout(async () => {
      try {
        const membres = await chercherMembres(q)
        if (!annule) setTrouves({ q, membres })
      } catch {
        // la liste des abonnés reste affichée
      }
    }, DELAI_RECHERCHE)
    return () => {
      annule = true
      clearTimeout(minuteur)
    }
  }, [q])

  // Les membres proposés : abonnés d'abord, puis profils publics (sans doublon)
  const mesAbonnes = (abonnes ?? []).filter((m) => m.username.includes(q))
  const dejaLa = new Set(mesAbonnes.map((m) => m.username))
  const publics = q && trouves.q === q ? trouves.membres.filter((m) => m.estPublic && !dejaLa.has(m.username)) : []
  const membres = [...mesAbonnes, ...publics]

  const collaborateurs = new Set((playlist.collaborateurs ?? []).map((c) => c.username))
  const invites = new Set((playlist.invitations ?? []).map((c) => c.username))

  async function inviter(username) {
    setEnvoi(username)
    try {
      await ajouterCollaborateur(playlist.id, username)
      signalerSucces('playlist.collaborateurs.invite', { username })
    } catch (e) {
      signalerErreur(e.message)
    } finally {
      setEnvoi(null)
    }
  }

  async function annuler(username) {
    setEnvoi(username)
    try {
      await retirerCollaborateur(playlist.id, username)
    } catch (e) {
      signalerErreur(e.message)
    } finally {
      setEnvoi(null)
    }
  }

  function fermer() {
    setRecherche('')
    onFermer()
  }

  function action(m) {
    if (collaborateurs.has(m.username)) {
      return (
        <button type="button" className="btn btn--petit" disabled>
          {t('playlist.collaborateurs.collabore')}
        </button>
      )
    }
    if (invites.has(m.username)) {
      return (
        <button type="button" className="btn btn--petit" disabled={envoi === m.username} aria-label={t('playlist.collaborateurs.annulerInvitation', { username: m.username })} onClick={() => annuler(m.username)}>
          {t('playlist.collaborateurs.annuler')}
        </button>
      )
    }
    return (
      <button type="button" className="btn btn--petit btn--plein" disabled={envoi === m.username} onClick={() => inviter(m.username)}>
        {t('playlist.collaborateurs.inviter')}
      </button>
    )
  }

  return (
    <Fenetre ouverte={ouverte} onFermer={fermer} titre={t('playlist.collaborateurs.inviterMenu')}>
      <label className="champ-filtre fenetre__recherche">
        <Icone nom="recherche" taille={18} />
        <input
          type="search"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          placeholder={t('playlist.collaborateurs.rechercher')}
          aria-label={t('playlist.collaborateurs.rechercher')}
        />
      </label>
      <div className="fenetre__liste">
        <p className="fenetre__intertitre">{q ? t('playlist.collaborateurs.resultats') : t('playlist.collaborateurs.suggestions')}</p>
        {chargement && !abonnes ? (
          <Chargement />
        ) : erreur ? (
          <p className="note-bas">{t(erreur.message)}</p>
        ) : (
          <ListeMembres
            membres={membres}
            onChoisir={fermer}
            vide={q ? t('playlist.collaborateurs.aucunResultat', { q: recherche.trim() }) : t('playlist.collaborateurs.aucunAbonne')}
            action={action}
          />
        )}
      </div>
      <p className="note-bas">{t('playlist.collaborateurs.explication')}</p>
    </Fenetre>
  )
}
