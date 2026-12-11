// =============================================================
// useEcranLarge.js — Vrai quand l'écran est assez large (bureau).
//
// Sert aux composants qui changent de FORME selon la largeur, et pas
// seulement de style (le CSS suffit pour le style) : par exemple les
// filtres, colonne à gauche sur ordinateur, feuille qui monte du bas
// sur mobile et tablette (fenêtre modale, avec son propre clavier).
// Se met à jour si on redimensionne la fenêtre ou tourne la tablette.
// =============================================================
import { useSyncExternalStore } from 'react'

export default function useEcranLarge(largeur = 1024) {
  const requete = `(min-width: ${largeur}px)`
  return useSyncExternalStore(
    (prevenir) => {
      const liste = window.matchMedia(requete)
      liste.addEventListener('change', prevenir)
      return () => liste.removeEventListener('change', prevenir)
    },
    () => window.matchMedia(requete).matches,
  )
}
