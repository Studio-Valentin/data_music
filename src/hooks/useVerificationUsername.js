// =============================================================
// useVerificationUsername.js — Vérifie un username pendant la frappe.
//
// On attend 300 ms sans frappe ("debounce") avant d'interroger le service,
// puis on renvoie l'état à afficher sous le champ :
//   'vide'    : rien de saisi
//   'verif'   : vérification en cours
//   'ok'      : nom valide et libre (ou nom actuel inchangé)
//   'erreur'  : trop court, caractère interdit, réservé, déjà pris…
// + "code" : la clé de traduction du message à afficher.
// =============================================================
import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'

export default function useVerificationUsername(valeur, actuel = null) {
  const { verifierUsername } = useAuth()
  // Dernier résultat reçu, avec la valeur à laquelle il correspond.
  const [resultat, setResultat] = useState({ pour: null, ok: false, code: '' })
  const nom = valeur.trim()

  useEffect(() => {
    if (!nom) return
    let annule = false
    const minuteur = setTimeout(async () => {
      const r = await verifierUsername(nom, actuel)
      if (!annule) setResultat({ pour: nom, ...r })
    }, 300)
    // Nettoyage : si l'utilisateur tape encore, on annule la vérification précédente.
    return () => {
      annule = true
      clearTimeout(minuteur)
    }
  }, [nom, actuel, verifierUsername])

  // L'état est "déduit" : si le résultat ne correspond pas à la valeur actuelle,
  // c'est qu'une vérification est en cours.
  if (!nom) return { etat: 'vide', code: 'username.aide' }
  if (resultat.pour !== nom) return { etat: 'verif', code: 'username.etats.verification' }
  return { etat: resultat.ok ? 'ok' : 'erreur', code: resultat.code }
}
