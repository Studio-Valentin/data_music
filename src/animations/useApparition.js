// =============================================================
// useApparition.js — Animation réutilisable d'entrée de page.
//
// Usage dans une page :
//   const conteneur = useApparition()
//   <section ref={conteneur}> ... <h1 data-anim>...</h1> ... </section>
//
// Tous les éléments portant l'attribut data-anim apparaissent
// l'un après l'autre (effet "cascade") en glissant vers le haut.
//
// Paramètre optionnel "dependances" : liste de valeurs qui, lorsqu'elles
// changent, rejouent l'animation. Utile quand le contenu arrive plus tard
// (ex. résultats de recherche) : useApparition([resultats])
// =============================================================
import { useRef } from 'react'
import { gsap, useGSAP } from './gsapSetup'

export default function useApparition(dependances = []) {
  // useRef crée une "référence" : un lien direct vers un élément HTML de la page.
  const conteneur = useRef(null)

  useGSAP(
    () => {
      // Si l'utilisateur a demandé moins d'animations dans son système
      // (réglage d'accessibilité), on n'anime pas.
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

      const elements = gsap.utils.toArray('[data-anim]', conteneur.current)
      if (elements.length === 0) return

      // gsap.from : on part de l'état décrit (invisible, 24px plus bas)
      // pour revenir à l'état normal défini en CSS.
      gsap.from(elements, {
        opacity: 0,
        y: 24,
        // Décalage entre chaque élément : 0,06 s, moins s'il y en a beaucoup
        // (sinon une playlist de 500 morceaux mettrait 30 s à apparaître).
        stagger: Math.min(0.06, 1.2 / elements.length),
        clearProps: 'opacity,transform', // nettoie les styles à la fin
      })
    },
    {
      scope: conteneur, // on ne cherche les [data-anim] qu'à l'intérieur du conteneur
      dependencies: dependances,
      revertOnUpdate: true, // remet tout à zéro avant de rejouer
    },
  )

  return conteneur
}
