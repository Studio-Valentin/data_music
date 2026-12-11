// =============================================================
// Connexion.jsx — Connexion, inscription et mot de passe oublié.
//
// Trois "modes" sur la même page :
//   'connexion'   : email + mot de passe
//   'inscription' : création de compte
//   'oubli'       : demande de réinitialisation du mot de passe
// + en mode démo : boutons "Continuer avec Google / Apple / Microsoft" simulés.
// Avec le vrai serveur : code d'invitation à l'inscription ; les e-mails et
// la connexion Google viendront plus tard (passe 2B).
//
// Après connexion, on renvoie l'utilisateur vers la page qu'il voulait
// voir (paramètre ?retour= dans l'adresse), sinon vers sa collection.
// =============================================================
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { COMPTE_DEMO } from '../services/usernames'
import { MODE_API } from '../services/mode'
import { adresseDeRetour } from '../utils/retour'
import useApparition from '../animations/useApparition'

const FOURNISSEURS = ['google', 'apple', 'microsoft']

export default function Connexion() {
  const { t } = useTranslation()
  const auth = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const retour = adresseDeRetour(params)

  // ?mode=inscription (bouton « Créer un compte » de l'en-tête) ouvre
  // directement l'onglet d'inscription. Si l'adresse change alors qu'on est
  // déjà sur la page, on suit (comparaison pendant l'affichage, sans effet).
  const modeUrl = params.get('mode') === 'inscription' ? 'inscription' : 'connexion'
  const [mode, setMode] = useState(modeUrl)
  const [modeUrlPrecedent, setModeUrlPrecedent] = useState(modeUrl)
  if (modeUrl !== modeUrlPrecedent) {
    setModeUrlPrecedent(modeUrl)
    setMode(modeUrl)
  }
  const [email, setEmail] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  const [invitation, setInvitation] = useState('')
  const [erreur, setErreur] = useState('')
  const [message, setMessage] = useState('')
  const [envoi, setEnvoi] = useState(false) // true pendant l'attente de la réponse

  const conteneur = useApparition([mode])

  // Déjà connecté ? Inutile d'afficher le formulaire.
  if (auth.estConnecte && !envoi) return <Navigate to={retour} replace />

  // Enveloppe commune : gère l'attente, les erreurs et la redirection.
  async function executer(action, rediriger = true) {
    setErreur('')
    setMessage('')
    setEnvoi(true)
    try {
      const utilisateur = await action()
      if (!rediriger) return
      // Nouveau membre sans username → étape "Choisis ton username" d'abord.
      if (utilisateur && !utilisateur.username) {
        navigate(`/bienvenue?retour=${encodeURIComponent(retour)}`, { replace: true })
      } else {
        navigate(retour, { replace: true })
      }
    } catch (e) {
      // Les services renvoient un code d'erreur que l'on traduit ici.
      setErreur(t(e.message, { defaultValue: t('auth.erreurs.inconnue') }))
    } finally {
      setEnvoi(false)
    }
  }

  function soumettre(e) {
    e.preventDefault()
    if (mode === 'connexion') executer(() => auth.connexion(email, motDePasse))
    else if (mode === 'inscription') executer(() => auth.inscription(email, motDePasse, invitation))
    else
      executer(async () => {
        await auth.motDePasseOublie(email)
        setMessage(t('auth.oubli.envoye', { email }))
      }, false)
  }

  function changerMode(nouveau) {
    setMode(nouveau)
    setErreur('')
    setMessage('')
  }

  return (
    <section ref={conteneur} className="page page--etroite">
      <h1 data-anim>{t(`auth.${mode}.titre`)}</h1>

      {/* Onglets Connexion / Inscription */}
      {mode !== 'oubli' && (
        <div data-anim className="onglets" role="tablist">
          {['connexion', 'inscription'].map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              className="onglets__onglet"
              onClick={() => changerMode(m)}
            >
              {t(`auth.${m}.onglet`)}
            </button>
          ))}
        </div>
      )}

      <form className="formulaire" onSubmit={soumettre} noValidate>
        <label data-anim className="champ">
          <span>{t('auth.email')}</span>
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>

        {mode !== 'oubli' && (
          <label data-anim className="champ">
            <span>{t('auth.motDePasse')}</span>
            <input
              type="password"
              // Aide les gestionnaires de mots de passe à proposer le bon choix
              autoComplete={mode === 'inscription' ? 'new-password' : 'current-password'}
              required
              minLength={8}
              value={motDePasse}
              onChange={(e) => setMotDePasse(e.target.value)}
            />
            {mode === 'inscription' && <small>{t('auth.inscription.aide')}</small>}
          </label>
        )}

        {MODE_API && mode === 'inscription' && (
          <label data-anim className="champ">
            <span>{t('auth.invitation.libelle')}</span>
            <input type="text" autoComplete="off" required value={invitation} onChange={(e) => setInvitation(e.target.value)} />
            <small>{t('auth.invitation.aide')}</small>
          </label>
        )}

        {/* role="alert" : le message est lu immédiatement par les lecteurs d'écran */}
        {erreur && (
          <p className="message message--erreur" role="alert">
            {erreur}
          </p>
        )}
        {message && (
          <p className="message message--succes" role="status">
            {message}
          </p>
        )}

        {mode === 'inscription' && (
          <p className="note-bas">
            {t('auth.inscription.conditions')} <Link to="/confidentialite">{t('legal.titre')}</Link>
          </p>
        )}

        <button data-anim type="submit" className="btn btn--plein" disabled={envoi}>
          {envoi ? t('commun.chargement') : t(`auth.${mode}.bouton`)}
        </button>

        {!MODE_API && mode === 'connexion' && (
          <button type="button" className="btn btn--lien" onClick={() => changerMode('oubli')}>
            {t('auth.oubli.lien')}
          </button>
        )}
        {mode === 'oubli' && (
          <button type="button" className="btn btn--lien" onClick={() => changerMode('connexion')}>
            {t('auth.oubli.retour')}
          </button>
        )}
      </form>

      {!MODE_API && mode !== 'oubli' && (
        <>
          <p data-anim className="separateur">
            <span>{t('auth.ou')}</span>
          </p>
          <div data-anim className="fournisseurs">
            {FOURNISSEURS.map((f) => (
              <button
                key={f}
                type="button"
                className="btn btn--fournisseur"
                disabled={envoi}
                onClick={() => executer(() => auth.connexionFournisseur(f))}
              >
                {t('auth.continuerAvec', { fournisseur: t(`auth.fournisseurs.${f}`) })}
              </button>
            ))}
          </div>

          {/* Encadré pratique pour tester le prototype */}
          <aside data-anim className="encart-demo">
            <p>{t('auth.demo.texte')}</p>
            <p>
              <code>{COMPTE_DEMO.email}</code> / <code>{COMPTE_DEMO.motDePasse}</code>
            </p>
            <button
              type="button"
              className="btn btn--petit"
              onClick={() => {
                changerMode('connexion')
                setEmail(COMPTE_DEMO.email)
                setMotDePasse(COMPTE_DEMO.motDePasse)
              }}
            >
              {t('auth.demo.remplir')}
            </button>
          </aside>
        </>
      )}
    </section>
  )
}
