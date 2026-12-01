// =============================================================
// Egaliseur.jsx — Petites barres qui "dansent" pendant la lecture.
//
// Repère visuel du morceau en cours (dans le lecteur, la tracklist,
// les playlists). Animation GSAP : chaque barre grandit et rétrécit
// en boucle (yoyo), avec un léger décalage entre les barres.
// À l'arrêt (ou si l'utilisateur préfère moins d'animations), les barres
// restent immobiles.
// =============================================================
import { useRef } from 'react'
import { gsap, useGSAP } from '../animations/gsapSetup'

export default function Egaliseur({ actif }) {
  const racine = useRef(null)

  useGSAP(
    () => {
      if (!actif || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      gsap.to('.egaliseur__barre', {
        scaleY: () => gsap.utils.random(0.3, 1), // hauteur au hasard à chaque répétition
        duration: 0.35,
        repeat: -1, // à l'infini
        yoyo: true, // aller-retour
        repeatRefresh: true, // nouvelle hauteur au hasard à chaque tour
        stagger: 0.12,
        ease: 'sine.inOut',
      })
    },
    { scope: racine, dependencies: [actif], revertOnUpdate: true },
  )

  return (
    <span ref={racine} className={`egaliseur ${actif ? 'egaliseur--actif' : ''}`} aria-hidden="true">
      <span className="egaliseur__barre" />
      <span className="egaliseur__barre" />
      <span className="egaliseur__barre" />
    </span>
  )
}
