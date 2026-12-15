// =============================================================
// Profil.jsx — Mon profil (réservé aux membres connectés).
//
// - En-tête : photo, username, date d'inscription, visibilité, puis
//   abonnés / abonnements (fenêtre avec recherche) et, s'il y en a, les
//   NOTIFICATIONS, chacune avec sa pastille rouge et sa fenêtre :
//   demandes d'abonnement et invitations à collaborer (accepter / refuser).
//   La pastille de la navigation se met à jour aussitôt (NotificationsContext).
//   L'e-mail n'est affiché nulle part sur la plateforme, pas même au membre.
// - Photo : l'icône « modifier » posée sur la photo ouvre une fenêtre
//   (importer une photo / supprimer la photo ; la croix la ferme)
// - Visibilité : profil public ou privé
// - Partager mon profil : lien à copier ou partage natif sur mobile
// - Nom d'utilisateur : modifier (vérifié en direct)
// - Mot de passe, déconnexion, suppression du compte
//
// La collection et la wantlist ont leurs propres pages (MaListe.jsx).
// =============================================================
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useNotifications } from '../context/NotificationsContext'
import { usePlaylists } from '../context/PlaylistsContext'
import { useConfirmation } from '../context/ConfirmationContext'
import { signalerErreur, signalerSucces } from '../utils/signaler'
import useApparition from '../animations/useApparition'
import useVerificationUsername from '../hooks/useVerificationUsername'
import { FORMATS_PHOTO, preparerPhoto } from '../utils/image'
import { partagerLien } from '../utils/partage'
import Avatar from '../components/Avatar'
import ChampUsername from '../components/ChampUsername'
import Reseau from '../components/Reseau'
import ListeMembres from '../components/ListeMembres'
import ListeInvitations from '../components/ListeInvitations'
import { accepterDemande, getDemandes, getProfilPublic, refuserDemande } from '../services/social'
import { getInvitations } from '../services/playlists'
import useChargement from '../hooks/useChargement'
import Icone from '../components/Icone'
import EtatErreur from '../components/EtatErreur'
import Fenetre from '../components/Fenetre'

// Petit composant local : message de succès ou d'erreur sous une section.
function Retour({ retour }) {
  if (!retour) return null
  return retour.type === 'erreur' ? (
    <p className="message message--erreur" role="alert">
      {retour.texte}
    </p>
  ) : (
    <p className="message message--succes" role="status">
      {retour.texte}
    </p>
  )
}

export default function Profil() {
  const { t, i18n } = useTranslation()
  const confirmer = useConfirmation()
  const navigate = useNavigate()
  const auth = useAuth()
  const { utilisateur } = auth
  const conteneur = useApparition()

  // Un message de retour par section : { type: 'succes' | 'erreur', texte }
  const [retours, setRetours] = useState({})
  const signaler = (section, type, cle, options) => setRetours((r) => ({ ...r, [section]: { type, texte: t(cle, options) } }))
  const effacer = (section) => setRetours((r) => ({ ...r, [section]: null }))
  const [enCours, setEnCours] = useState(null) // section en cours d'enregistrement

  // Enveloppe commune : attente, message de succès, traduction des erreurs.
  async function executer(section, action, cleSucces) {
    effacer(section)
    setEnCours(section)
    try {
      await action()
      if (cleSucces) signaler(section, 'succes', cleSucces)
      return true
    } catch (e) {
      signaler(section, 'erreur', e.message, { defaultValue: t('auth.erreurs.inconnue') })
      return false
    } finally {
      setEnCours(null)
    }
  }

  // ---------- Photo (dans sa fenêtre) ----------
  const [fenetrePhoto, setFenetrePhoto] = useState(false)
  function fermerPhoto() {
    setFenetrePhoto(false)
    effacer('photo')
  }
  // Réussite : la fenêtre se ferme et un message bref le confirme en haut de
  // l'écran. Échec : la fenêtre reste ouverte et explique pourquoi.
  async function changerPhoto(obtenirPhoto, cleSucces) {
    if (await executer('photo', async () => auth.modifierProfil({ photo: await obtenirPhoto() }))) {
      setFenetrePhoto(false)
      signalerSucces(cleSucces)
    }
  }
  function choisirPhoto(e) {
    const fichier = e.target.files[0]
    e.target.value = '' // permet de re-choisir le même fichier ensuite
    if (fichier) changerPhoto(() => preparerPhoto(fichier), 'profil.photo.succes')
  }

  // ---------- Username ----------
  const [nom, setNom] = useState(utilisateur.username)
  const verification = useVerificationUsername(nom, utilisateur.username)
  const nomModifie = nom.trim() !== utilisateur.username
  function enregistrerNom(e) {
    e.preventDefault()
    if (verification.etat === 'ok' && nomModifie) executer('username', () => auth.definirUsername(nom), 'profil.username.succes')
  }

  // ---------- Visibilité ----------
  function basculerVisibilite() {
    const estPublic = !utilisateur.estPublic
    executer('visibilite', () => auth.modifierProfil({ estPublic }), estPublic ? 'profil.visibilite.devenuPublic' : 'profil.visibilite.devenuPrive')
  }

  // ---------- Partage ----------
  // Adresse du futur profil public (page créée avec le volet social).
  const lienProfil = `${window.location.origin}/u/${utilisateur.username}`
  async function partager() {
    effacer('partage')
    const resultat = await partagerLien({ url: lienProfil, titre: t('profil.partage.titreLien', { username: utilisateur.username }) })
    if (resultat === 'copie') signaler('partage', 'succes', 'profil.partage.copie')
    if (resultat === 'echec') signaler('partage', 'erreur', 'profil.partage.echec')
  }

  // ---------- Abonnés, abonnements et notifications ----------
  const notifications = useNotifications()
  const mesPlaylists = usePlaylists()
  const [fenetreDemandes, setFenetreDemandes] = useState(false)
  const [fenetreInvitations, setFenetreInvitations] = useState(false)
  const [versionReseau, setVersionReseau] = useState(0)
  const { donnees: monProfil } = useChargement(() => getProfilPublic(utilisateur.username), [utilisateur.username, utilisateur.estPublic, versionReseau])
  // Les listes se rechargent aussi quand le compteur de notifications change
  // (une demande arrivée pendant qu'on est sur la page).
  const { donnees: demandes, erreur: erreurDemandes, recharger: rechargerDemandes } = useChargement(
    () => getDemandes(),
    [utilisateur.estPublic, versionReseau, notifications.demandes],
  )
  const { donnees: invitations, erreur: erreurInvitations, recharger: rechargerInvitations } = useChargement(
    () => getInvitations(),
    [versionReseau, notifications.invitations],
  )
  // Après une réponse : listes, compteurs (abonnés) et pastille à jour
  function apresReponse() {
    setVersionReseau((v) => v + 1)
    notifications.recharger()
  }
  async function repondre(action, username) {
    try {
      await action(username)
    } catch (e) {
      signalerErreur(e.message)
    }
    apresReponse()
  }
  // Invitation à collaborer : acceptée, la playlist rejoint « Mes playlists »
  async function repondreInvitation(playlist, accepter) {
    try {
      if (accepter) {
        await mesPlaylists.accepterInvitation(playlist.id)
        signalerSucces('social.invitations.acceptee', { nom: playlist.nom })
      } else {
        await mesPlaylists.refuserInvitation(playlist.id)
      }
    } catch (e) {
      signalerErreur(e.message)
    }
    apresReponse()
  }

  // ---------- Mot de passe ----------
  const [ancien, setAncien] = useState('')
  const [nouveau, setNouveau] = useState('')
  const aUnMotDePasse = utilisateur.fournisseur === 'email' // Google / Apple / Microsoft : géré chez eux
  async function soumettreMotDePasse(e) {
    e.preventDefault()
    const ok = await executer('motDePasse', () => auth.changerMotDePasse(ancien, nouveau), 'profil.motDePasse.succes')
    if (ok) {
      setAncien('')
      setNouveau('')
    }
  }

  // ---------- Compte ----------
  async function confirmerSuppression() {
    // Fenêtre de confirmation du kit (voir ConfirmationContext.jsx)
    if (await confirmer({ titre: t('profil.compte.confirmerSuppression'), action: t('profil.compte.supprimer'), danger: true })) {
      // On quitte d'abord la page protégée, sinon elle redirigerait vers /connexion
      navigate('/')
      await auth.supprimerCompte().catch((e) => signalerErreur(e.message))
    }
  }
  function seDeconnecter() {
    navigate('/') // même raison que ci-dessus
    auth.deconnexion().catch((e) => signalerErreur(e.message))
  }

  return (
    <section ref={conteneur} className="page page--etroite profil">
      {/* En-tête : photo (modifiable) + identité + réseau */}
      <header data-anim className="profil__identite">
        <div className="profil__photo">
          <Avatar utilisateur={utilisateur} taille="grande" />
          <button type="button" className="profil__photo-modifier" aria-haspopup="dialog" aria-label={t('profil.photo.modifier')} title={t('profil.photo.modifier')} onClick={() => setFenetrePhoto(true)}>
            <Icone nom="modifier" taille={18} />
          </button>
        </div>
        <div>
          <h1>@{utilisateur.username}</h1>
          <p className="page__intro">
            {t('profil.membreDepuis', { date: new Date(utilisateur.creeLe).toLocaleDateString(i18n.language) })}
          </p>
          <span className={`badge ${utilisateur.estPublic ? 'badge--accent' : ''}`}>
            {utilisateur.estPublic ? (
              t('profil.visibilite.public')
            ) : (
              <>
                <Icone nom="prive" taille={14} /> {t('profil.visibilite.prive')}
              </>
            )}
          </span>
          {/* Abonnés · abonnements · demandes en attente (s'il y en a) */}
          {monProfil && (
            <Reseau profil={monProfil}>
              {demandes?.length > 0 && (
                <button type="button" className="reseau__compteur reseau__demandes" aria-haspopup="dialog" onClick={() => setFenetreDemandes(true)}>
                  <span className="pastille-alerte" aria-hidden="true" />
                  {t('social.demandes.bouton', { count: demandes.length })}
                </button>
              )}
              {invitations?.length > 0 && (
                <button type="button" className="reseau__compteur reseau__demandes" aria-haspopup="dialog" onClick={() => setFenetreInvitations(true)}>
                  <span className="pastille-alerte" aria-hidden="true" />
                  {t('social.invitations.bouton', { count: invitations.length })}
                </button>
              )}
            </Reseau>
          )}
          {/* Notifications impossibles à charger : on le dit (et non « aucune ») */}
          {erreurDemandes && <EtatErreur erreur={erreurDemandes} recharger={rechargerDemandes} titre={t('social.demandes.titre')} />}
          {erreurInvitations && <EtatErreur erreur={erreurInvitations} recharger={rechargerInvitations} titre={t('social.invitations.titre')} />}
        </div>
      </header>

      {/* Fenêtre « Photo de profil » : importer, supprimer (la croix ferme) */}
      <Fenetre
        ouverte={fenetrePhoto}
        onFermer={fermerPhoto}
        titre={t('profil.photo.titre')}
        pied={
          <>
            {utilisateur.photo && (
              <button type="button" className="btn btn--danger" disabled={enCours === 'photo'} onClick={() => changerPhoto(() => null, 'profil.photo.supprimee')}>
                {t('profil.photo.supprimer')}
              </button>
            )}
            {/* Le vrai <input type="file"> est caché : le <label> stylé en bouton l'ouvre.
                Il reste atteignable au clavier grâce à la classe visuellement-cache. */}
            <label className={`btn btn--plein ${enCours === 'photo' ? 'btn--attente' : ''}`}>
              <Icone nom="importer" taille={18} />
              {t('profil.photo.importer')}
              <input type="file" accept={FORMATS_PHOTO.join(',')} className="visuellement-cache" onChange={choisirPhoto} />
            </label>
          </>
        }
      >
        <div className="profil__photo-apercu">
          <Avatar utilisateur={utilisateur} taille="grande" />
          <p className="note-bas">{t('profil.photo.aide')}</p>
        </div>
        <Retour retour={retours.photo} />
      </Fenetre>

      {/* Fenêtre « Demandes d'abonnement » : accepter ou refuser */}
      <Fenetre ouverte={fenetreDemandes && demandes?.length > 0} onFermer={() => setFenetreDemandes(false)} titre={t('social.demandes.titre')}>
        <ListeMembres
          membres={demandes ?? []}
          vide={t('social.demandes.vide')}
          onChoisir={() => setFenetreDemandes(false)}
          action={(m) => (
            <span className="liste-membres__actions">
              <button type="button" className="btn btn--petit btn--plein" onClick={() => repondre(accepterDemande, m.username)}>
                {t('social.demandes.accepter')}
              </button>
              <button type="button" className="btn btn--petit" onClick={() => repondre(refuserDemande, m.username)}>
                {t('social.demandes.refuser')}
              </button>
            </span>
          )}
        />
      </Fenetre>

      {/* Fenêtre « Invitations à collaborer » : accepter ou refuser */}
      <Fenetre ouverte={fenetreInvitations && invitations?.length > 0} onFermer={() => setFenetreInvitations(false)} titre={t('social.invitations.titre')}>
        <p className="note-bas">{t('social.invitations.explication')}</p>
        <ListeInvitations invitations={invitations ?? []} repondre={repondreInvitation} onChoisir={() => setFenetreInvitations(false)} />
      </Fenetre>

      {/* Visibilité */}
      <section data-anim className="bloc">
        <h2>{t('profil.visibilite.titre')}</h2>
        {/* role="switch" : un interrupteur on/off, annoncé comme tel par les lecteurs d'écran */}
        <button
          type="button"
          role="switch"
          aria-checked={utilisateur.estPublic}
          className="interrupteur"
          disabled={enCours === 'visibilite'}
          onClick={basculerVisibilite}
        >
          <span className="interrupteur__piste" aria-hidden="true">
            <span className="interrupteur__bouton" />
          </span>
          {t('profil.visibilite.libelle')}
        </button>
        <p className="note-bas">
          {utilisateur.estPublic ? t('profil.visibilite.explicationPublic') : t('profil.visibilite.explicationPrive')}
        </p>
        <Retour retour={retours.visibilite} />
      </section>

      {/* Partage */}
      <section data-anim className="bloc">
        <h2>{t('profil.partage.titre')}</h2>
        <div className="profil__partage">
          <input type="text" readOnly value={lienProfil} aria-label={t('profil.partage.lien')} onFocus={(e) => e.target.select()} />
          <button type="button" className="btn" onClick={partager}>
            {t('profil.partage.bouton')}
          </button>
        </div>
        {!utilisateur.estPublic && <p className="note-bas">{t('profil.partage.prive')}</p>}
        <Retour retour={retours.partage} />
        <Link to={`/u/${utilisateur.username}`} className="btn btn--lien">
          {t('social.reseau.voir')}
        </Link>
      </section>

      {/* Nom d'utilisateur */}
      <section data-anim className="bloc">
        <h2>{t('profil.username.titre')}</h2>
        <form className="formulaire" onSubmit={enregistrerNom} noValidate>
          <ChampUsername
            valeur={nom}
            onChange={(v) => {
              setNom(v)
              effacer('username')
            }}
            verification={verification}
            libelleCache
          />
          <button type="submit" className="btn btn--plein" disabled={!nomModifie || verification.etat !== 'ok' || enCours === 'username'}>
            {enCours === 'username' ? t('commun.chargement') : t('profil.username.bouton')}
          </button>
        </form>
        <Retour retour={retours.username} />
      </section>

      {/* Mot de passe */}
      <section data-anim className="bloc">
        <h2>{t('profil.motDePasse.titre')}</h2>
        {aUnMotDePasse ? (
          <form className="formulaire" onSubmit={soumettreMotDePasse} noValidate>
            <label className="champ">
              <span>{t('profil.motDePasse.ancien')}</span>
              <input type="password" autoComplete="current-password" required value={ancien} onChange={(e) => setAncien(e.target.value)} />
            </label>
            <label className="champ">
              <span>{t('profil.motDePasse.nouveau')}</span>
              <input type="password" autoComplete="new-password" required minLength={8} value={nouveau} onChange={(e) => setNouveau(e.target.value)} />
              <small>{t('auth.inscription.aide')}</small>
            </label>
            <Retour retour={retours.motDePasse} />
            <button type="submit" className="btn btn--plein" disabled={enCours === 'motDePasse' || !ancien || !nouveau}>
              {enCours === 'motDePasse' ? t('commun.chargement') : t('profil.motDePasse.bouton')}
            </button>
          </form>
        ) : (
          <p>{t('profil.motDePasse.fournisseur', { fournisseur: t(`auth.fournisseurs.${utilisateur.fournisseur}`) })}</p>
        )}
      </section>

      {/* Déconnexion et suppression */}
      <section data-anim className="bloc compte">
        <h2>{t('profil.compte.titre')}</h2>
        <div className="compte__actions">
          <button type="button" className="btn" onClick={seDeconnecter}>
            {t('profil.compte.deconnexion')}
          </button>
          {/* Droit d'accès (RGPD) : fichier préparé par le serveur */}
          <a className="btn" href="/api/compte/export" download>
            {t('profil.compte.exporter')}
          </a>
          <button type="button" className="btn btn--danger" onClick={confirmerSuppression}>
            {t('profil.compte.supprimer')}
          </button>
        </div>
      </section>
    </section>
  )
}
