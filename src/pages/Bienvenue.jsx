// =============================================================
// Bienvenue.jsx — Étape "Choisis ton username" (/bienvenue).
//
// Affichée une seule fois, juste après l'inscription (e-mail ou
// Google / Apple / Microsoft). Deux possibilités :
//   - choisir un nom libre (vérifié en direct) → "Valider" ;
//   - "Passer cette étape" → un nom générique est attribué
//     (username01, username02…), modifiable plus tard dans Mon profil.
// Ensuite, l'utilisateur est renvoyé vers la page prévue (?retour=).
// =============================================================
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import useVerificationUsername from '../hooks/useVerificationUsername'
import useApparition from '../animations/useApparition'
import ChampUsername from '../components/ChampUsername'
import { adresseDeRetour } from '../utils/retour'

export default function Bienvenue() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const retour = adresseDeRetour(params)
  const { estConnecte, doitChoisirUsername, definirUsername, passerUsername } = useAuth()

  const [nom, setNom] = useState('')
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const verification = useVerificationUsername(nom)
  const conteneur = useApparition()

  // Page réservée aux nouveaux membres qui n'ont pas encore de username.
  if (!estConnecte) return <Navigate to="/connexion" replace />
  if (!doitChoisirUsername && !envoi) return <Navigate to={retour} replace />

  async function executer(action) {
    setErreur('')
    setEnvoi(true)
    try {
      await action()
      navigate(retour, { replace: true })
    } catch (e) {
      setErreur(t(e.message, { defaultValue: t('auth.erreurs.inconnue') }))
      setEnvoi(false)
    }
  }

  function valider(e) {
    e.preventDefault()
    if (verification.etat === 'ok') executer(() => definirUsername(nom))
  }

  return (
    <section ref={conteneur} className="page page--etroite">
      <h1 data-anim>{t('bienvenue.titre')}</h1>
      <p data-anim className="page__intro">
        {t('bienvenue.intro')}
      </p>

      <form data-anim className="formulaire" onSubmit={valider} noValidate>
        <ChampUsername valeur={nom} onChange={setNom} verification={verification} />

        {erreur && (
          <p className="message message--erreur" role="alert">
            {erreur}
          </p>
        )}

        <button type="submit" className="btn btn--plein" disabled={envoi || verification.etat !== 'ok'}>
          {envoi ? t('commun.chargement') : t('bienvenue.valider')}
        </button>
      </form>

      <div data-anim className="bienvenue__passer">
        <button type="button" className="btn btn--lien" disabled={envoi} onClick={() => executer(passerUsername)}>
          {t('bienvenue.passer')}
        </button>
        <p className="note-bas">{t('bienvenue.passerAide')}</p>
      </div>
    </section>
  )
}
