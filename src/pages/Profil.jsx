// =============================================================
// Profil.jsx — Mon profil (réservé aux membres connectés).
//
// - En-tête : photo, username, e-mail, date d'inscription
// - Photo de profil : ajouter / changer / supprimer
// - Nom d'utilisateur : modifier (vérifié en direct)
// - Visibilité : profil public ou privé
// - Partager mon profil : lien à copier ou partage natif sur mobile
// - Mot de passe, déconnexion, suppression du compte
//
// La collection et la wantlist ont leurs propres pages (MaListe.jsx).
// Les abonnés / abonnements arriveront avec le volet social (étape 6).
// =============================================================
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useConfirmation } from '../context/ConfirmationContext'
import { MODE_API } from '../services/mode'
import { signalerErreur } from '../utils/signaler'
import useApparition from '../animations/useApparition'
import useVerificationUsername from '../hooks/useVerificationUsername'
import { FORMATS_PHOTO, preparerPhoto } from '../utils/image'
import { partagerLien } from '../utils/partage'
import Avatar from '../components/Avatar'
import ChampUsername from '../components/ChampUsername'
import Reseau from '../components/Reseau'
import ListeMembres from '../components/ListeMembres'
import { accepterDemande, getDemandes, getProfilPublic, refuserDemande } from '../services/social'
import useChargement from '../hooks/useChargement'
import Icone from '../components/Icone'
import EtatErreur from '../components/EtatErreur'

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

  // ---------- Photo ----------
  async function choisirPhoto(e) {
    const fichier = e.target.files[0]
    e.target.value = '' // permet de re-choisir le même fichier ensuite
    if (!fichier) return
    await executer('photo', async () => auth.modifierProfil({ photo: await preparerPhoto(fichier) }), 'profil.photo.succes')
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

  // ---------- Abonnés, abonnements et demandes ----------
  const [versionReseau, setVersionReseau] = useState(0)
  const { donnees: monProfil } = useChargement(() => getProfilPublic(utilisateur.username), [utilisateur.username, utilisateur.estPublic, versionReseau])
  const { donnees: demandes, erreur: erreurDemandes, recharger: rechargerDemandes } = useChargement(() => getDemandes(), [utilisateur.estPublic, versionReseau])
  async function repondre(action, username) {
    try {
      await action(username)
    } catch (e) {
      signalerErreur(e.message)
    }
    setVersionReseau((v) => v + 1)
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
      {/* En-tête : photo + identité */}
      <header data-anim className="profil__identite">
        <Avatar utilisateur={utilisateur} taille="grande" />
        <div>
          <h1>@{utilisateur.username}</h1>
          <p className="page__intro">
            {utilisateur.email} ·{' '}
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
        </div>
      </header>

      {/* Photo de profil */}
      <section data-anim className="bloc">
        <h2>{t('profil.photo.titre')}</h2>
        <div className="profil__actions">
          {/* Le vrai <input type="file"> est caché : le <label> stylé en bouton l'ouvre.
              Il reste atteignable au clavier grâce à la classe visuellement-cache. */}
          <label className={`btn ${enCours === 'photo' ? 'btn--attente' : ''}`}>
            {utilisateur.photo ? t('profil.photo.changer') : t('profil.photo.ajouter')}
            <input type="file" accept={FORMATS_PHOTO.join(',')} className="visuellement-cache" onChange={choisirPhoto} />
          </label>
          {utilisateur.photo && (
            <button type="button" className="btn btn--lien" onClick={() => executer('photo', () => auth.modifierProfil({ photo: null }), 'profil.photo.supprimee')}>
              {t('profil.photo.supprimer')}
            </button>
          )}
        </div>
        <p className="note-bas">{t('profil.photo.aide')}</p>
        <Retour retour={retours.photo} />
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
      </section>

      {/* Abonnés, abonnements, demandes d'abonnement */}
      <section data-anim className="bloc">
        <h2>{t('social.reseau.titre')}</h2>
        {monProfil && <Reseau profil={monProfil} />}
        <Link to={`/u/${utilisateur.username}`} className="btn btn--lien">
          {t('social.reseau.voir')}
        </Link>
        {/* Demandes impossibles à charger : on le dit (et non « aucune demande ») */}
        {erreurDemandes && <EtatErreur erreur={erreurDemandes} recharger={rechargerDemandes} titre={t('social.demandes.titre')} />}
        {!erreurDemandes && (demandes?.length > 0 || !utilisateur.estPublic) && (
          <>
            <h3>{t('social.demandes.titre')}</h3>
            <ListeMembres
              membres={demandes ?? []}
              vide={t('social.demandes.vide')}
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
          </>
        )}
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
          {MODE_API && (
            <a className="btn" href="/api/compte/export" download>
              {t('profil.compte.exporter')}
            </a>
          )}
          <button type="button" className="btn btn--danger" onClick={confirmerSuppression}>
            {t('profil.compte.supprimer')}
          </button>
        </div>
      </section>
    </section>
  )
}
