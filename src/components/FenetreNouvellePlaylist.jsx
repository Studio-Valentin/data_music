// =============================================================
// FenetreNouvellePlaylist.jsx — Fenêtre « Nouvelle playlist », la même
// partout : page Playlists, et « Ajouter à une playlist » (fiche disque,
// tableau d'une playlist, lecteur).
//
// Contenu : le nom, l'interrupteur « Playlist publique » (activé par
// défaut), l'interrupteur « Inviter un collaborateur », puis Annuler / Créer.
// Si « Inviter un collaborateur » est activé, la fenêtre d'invitation
// (InviterCollaborateur, la même que depuis une playlist) s'ouvre juste
// après la création ; « apresCreation » est appelée quand tout est fini.
//
// Props :
//   ouverte, onFermer : comme Fenetre
//   morceaux          : morceaux à mettre dans la nouvelle playlist (facultatif)
//   apresCreation(playlist, invitations) : ex. aller sur la playlist, ou
//                     afficher un message ; invitations = nombre envoyées
// =============================================================
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import { usePlaylists } from '../context/PlaylistsContext'
import Fenetre from './Fenetre'
import InviterCollaborateur from './InviterCollaborateur'

// Un interrupteur (role="switch") avec son explication en dessous
function Interrupteur({ actif, basculer, libelle, aide }) {
  const idAide = useId()
  return (
    <div className="nouvelle-playlist__option">
      <button type="button" role="switch" aria-checked={actif} aria-describedby={aide ? idAide : undefined} className="interrupteur" onClick={basculer}>
        <span className="interrupteur__piste" aria-hidden="true">
          <span className="interrupteur__bouton" />
        </span>
        {libelle}
      </button>
      {aide && (
        <p id={idAide} className="note-bas">
          {aide}
        </p>
      )}
    </div>
  )
}

export default function FenetreNouvellePlaylist({ ouverte, onFermer, morceaux = [], apresCreation }) {
  const { t } = useTranslation()
  const { utilisateur } = useAuth()
  const { creer, trouver } = usePlaylists()
  const idFormulaire = useId()
  const [nom, setNom] = useState('')
  const [publique, setPublique] = useState(true) // publique par défaut
  const [inviter, setInviter] = useState(false)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  const [creee, setCreee] = useState(null) // playlist créée, en attente des invitations

  function reinitialiser() {
    setNom('')
    setPublique(true)
    setInviter(false)
    setErreur('')
    setCreee(null)
  }
  function annuler() {
    reinitialiser()
    onFermer()
  }
  function terminer(playlist, invitations = 0) {
    reinitialiser()
    onFermer()
    apresCreation?.(playlist, invitations)
  }

  async function creerPlaylist(e) {
    e.preventDefault()
    if (!nom.trim() || envoi) return
    setEnvoi(true)
    setErreur('')
    try {
      const playlist = await creer(nom, morceaux, 'creee', { estPublique: publique })
      if (inviter) setCreee(playlist)
      else terminer(playlist)
    } catch (err) {
      setErreur(t(err.message))
    } finally {
      setEnvoi(false)
    }
  }

  // Aide sous « Playlist publique » : un profil privé limite sa visibilité
  const aidePublique = !publique
    ? t('playlists.creation.explicationPrivee')
    : utilisateur?.estPublic
      ? t('playlists.creation.explicationPublique')
      : t('playlist.profilPrive')

  return (
    <>
      <Fenetre
        ouverte={ouverte && !creee}
        onFermer={annuler}
        titre={t('playlists.nouvelle')}
        pied={
          <>
            <button type="button" className="btn" onClick={annuler}>
              {t('commun.annuler')}
            </button>
            <button type="submit" form={idFormulaire} className={`btn btn--plein ${envoi ? 'btn--attente' : ''}`} disabled={!nom.trim() || envoi}>
              {t('playlists.creer')}
            </button>
          </>
        }
      >
        <form id={idFormulaire} className="nouvelle-playlist" onSubmit={creerPlaylist} noValidate>
          <label className="champ">
            <span>{t('playlists.nom')}</span>
            <input data-autofocus type="text" maxLength={60} placeholder={t('playlists.nomPlaceholder')} value={nom} onChange={(e) => setNom(e.target.value)} />
          </label>
          <Interrupteur actif={publique} basculer={() => setPublique((p) => !p)} libelle={t('playlists.creation.publique')} aide={aidePublique} />
          {/* Inviter : il faut un username pour avoir des abonnés */}
          {utilisateur?.username && (
            <Interrupteur actif={inviter} basculer={() => setInviter((i) => !i)} libelle={t('playlists.creation.inviter')} aide={inviter ? t('playlists.creation.inviterAide') : null} />
          )}
          {erreur && (
            <p className="message message--erreur" role="alert">
              {erreur}
            </p>
          )}
        </form>
      </Fenetre>

      {/* Étape 2 (facultative) : inviter des collaborateurs. La playlist vient
          du contexte, pour voir aussitôt les invitations envoyées. */}
      {creee && <InviterCollaborateur playlist={trouver(creee.id) ?? creee} ouverte={ouverte} annoncer={false} onFermer={(n) => terminer(creee, n)} />}
    </>
  )
}
