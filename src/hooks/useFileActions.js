// =============================================================
// useFileActions.js — Exécuter des actions l'une APRÈS l'autre.
//
// Avec un vrai serveur, deux actions rapides (déplacer un morceau deux fois…)
// pourraient arriver ou revenir dans le désordre. Ici, chacune attend la fin de
// la précédente, même si celle-ci a échoué.
// =============================================================
import { useCallback, useRef } from 'react'

export default function useFileActions() {
  const derniere = useRef(Promise.resolve())
  return useCallback((action) => {
    const resultat = derniere.current.then(action)
    derniere.current = resultat.catch(() => {})
    return resultat
  }, [])
}
