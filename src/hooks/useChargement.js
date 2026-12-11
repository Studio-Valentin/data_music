// =============================================================
// useChargement.js — Appeler un service et suivre son état.
//
// Usage :
//   const { donnees, chargement, erreur, recharger } = useChargement(() => getDisque(id), [id])
//
// - chargement : true pendant l'attente (pour afficher "Chargement…")
// - donnees    : le résultat une fois arrivé
// - erreur     : renseignée si l'appel a échoué
// - recharger  : relance l'appel (bouton « Réessayer » de <EtatErreur>)
// Le second paramètre (dépendances) indique quand relancer l'appel :
// ici, à chaque fois que "id" change.
//
// 💡 Lors du passage aux vraies API, ce hook pourra être remplacé
// par TanStack Query, qui ajoute un cache automatique.
// =============================================================
// Les dépendances sont fournies par la page appelante : l'outil de vérification
// (linter) ne peut pas les contrôler, on désactive donc cette règle ici.
/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useState } from 'react'

export default function useChargement(fonction, dependances) {
  const [etat, setEtat] = useState({ donnees: null, chargement: true, erreur: null })
  // Chaque essai a un numéro : l'augmenter relance l'effet ci-dessous.
  const [essai, setEssai] = useState(0)

  useEffect(() => {
    let annule = false // si la page change avant la réponse, on ignore celle-ci
    setEtat((e) => ({ ...e, chargement: true, erreur: null }))
    fonction()
      .then((donnees) => !annule && setEtat({ donnees, chargement: false, erreur: null }))
      .catch((erreur) => !annule && setEtat({ donnees: null, chargement: false, erreur }))
    return () => {
      annule = true
    }
  }, [...dependances, essai])

  return { ...etat, recharger: () => setEssai((n) => n + 1) }
}
