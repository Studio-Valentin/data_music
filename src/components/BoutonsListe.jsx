// =============================================================
// BoutonsListe.jsx — Boutons "Collection" et "Wantlist".
//
// - Si le disque n'est pas dans la liste : "+ Collection" l'ajoute.
// - S'il y est déjà : le bouton devient "✓ Collection" et le retire au clic.
// - Visiteur non connecté : on l'envoie vers la page de connexion,
//   avec l'adresse actuelle pour le ramener ici ensuite.
// Un petit "rebond" GSAP confirme visuellement l'action.
// =============================================================
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'
import { gsap, useGSAP } from '../animations/gsapSetup'
import { useAuth } from '../context/AuthContext'
import { useListes } from '../context/ListesContext'
import { LISTES } from '../services/listes'

export default function BoutonsListe({ idDisque, compact = false }) {
  const { t } = useTranslation()
  const { estConnecte } = useAuth()
  const { estDans, ajouter, retirer } = useListes()
  const navigate = useNavigate()
  const location = useLocation()
  const conteneur = useRef(null)
  const { contextSafe } = useGSAP({ scope: conteneur })

  const rebond = contextSafe((bouton) => {
    gsap.fromTo(bouton, { scale: 0.85 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' })
  })

  async function basculer(liste, evenement) {
    // Empêche le clic d'ouvrir aussi la fiche quand le bouton est dans une carte.
    evenement.preventDefault()
    evenement.stopPropagation()

    if (!estConnecte) {
      const retour = encodeURIComponent(location.pathname + location.search)
      navigate(`/connexion?retour=${retour}`)
      return
    }
    rebond(evenement.currentTarget)
    if (estDans(liste, idDisque)) await retirer(liste, idDisque)
    else await ajouter(liste, idDisque)
  }

  return (
    <div ref={conteneur} className={`boutons-liste ${compact ? 'boutons-liste--compact' : ''}`}>
      {LISTES.map((liste) => {
        const present = estDans(liste, idDisque)
        return (
          <button
            key={liste}
            type="button"
            className={`btn btn--liste ${present ? 'btn--actif' : ''}`}
            aria-pressed={present}
            title={t(present ? `listes.retirerDe.${liste}` : `listes.ajouterA.${liste}`)}
            onClick={(e) => basculer(liste, e)}
          >
            <span aria-hidden="true">{present ? '✓' : '+'}</span> {t(`listes.noms.${liste}`)}
          </button>
        )
      })}
    </div>
  )
}
