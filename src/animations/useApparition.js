// =============================================================
// useApparition.js — Animation réutilisable d'entrée de page.
//
// Usage dans une page :
//   const conteneur = useApparition()
//   <section ref={conteneur}> ... <h1 data-anim>...</h1> ... </section>
//
// Tous les éléments portant l'attribut data-anim apparaissent
// l'un après l'autre (effet "cascade") en glissant vers le haut.
// =============================================================
import { useRef } from 'react'
import { gsap, useGSAP } from './gsapSetup'

export default function useApparition() {
  // useRef crée une "référence" : un lien direct vers un élément HTML de la page.
  const conteneur = useRef(null)

  useGSAP(
    () => {
      // Si l'utilisateur a demandé moins d'animations dans son système
      // (réglage d'accessibilité), on n'anime pas.
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

      // gsap.from : on part de l'état décrit (invisible, 24px plus bas)
      // pour revenir à l'état normal défini en CSS.
      gsap.from('[data-anim]', {
        opacity: 0,
        y: 24,
        stagger: 0.1, // 0,1 s de décalage entre chaque élément
      })
    },
    // scope : on ne cherche les [data-anim] qu'à l'intérieur du conteneur
    { scope: conteneur },
  )

  return conteneur
}
