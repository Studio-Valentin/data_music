// =============================================================
// BoutonAbonnement.jsx — Suivre / Demander à suivre / Ne plus suivre.
//
// Selon "relation" (voir services/social.js) :
//   null         → « Suivre » (profil public) ou « Demander à suivre » (privé)
//   'en_attente' → « Demande envoyée » ; un clic l'annule
//   'accepte'    → « Supprimer » dans une liste de membres (petit), sinon
//                  « Ne plus suivre » (sur la page d'un profil, « Supprimer »
//                  seul ne dirait pas ce qu'on supprime)
//   'moi'        → rien
// Un visiteur est d'abord envoyé vers la connexion.
// "onChange" reçoit le profil à jour.
// =============================================================
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { sAbonner, seDesabonner } from '../services/social'
import { signalerErreur } from '../utils/signaler'

export default function BoutonAbonnement({ membre, onChange, petit = false }) {
  const { t } = useTranslation()
  const { estConnecte } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [envoi, setEnvoi] = useState(false)
  const { username, estPublic, relation } = membre
  if (relation === 'moi') return null

  async function cliquer() {
    if (!estConnecte) return navigate(`/connexion?retour=${encodeURIComponent(location.pathname)}`)
    setEnvoi(true)
    try {
      onChange?.(await (relation ? seDesabonner(username) : sAbonner(username)))
    } catch (e) {
      signalerErreur(e.message)
    } finally {
      setEnvoi(false)
    }
  }

  const libelle = relation === 'accepte' ? t(petit ? 'social.supprimer' : 'social.nePlusSuivreMembre') : relation === 'en_attente' ? t('social.demandeEnvoyee') : estPublic ? t('social.sAbonner') : t('social.demander')
  return (
    <button
      type="button"
      className={`btn ${petit ? 'btn--petit' : ''} ${relation ? '' : 'btn--plein'}`}
      disabled={envoi}
      aria-pressed={relation === 'accepte'}
      title={relation === 'en_attente' ? t('social.annulerDemande') : undefined}
      onClick={cliquer}
    >
      {libelle}
    </button>
  )
}
