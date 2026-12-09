// =============================================================
// Pochette.jsx — La pochette d'un disque.
//
// Disque Discogs : sa vraie pochette, affichée DEPUIS Discogs (on ne la
// copie jamais chez nous). Si elle ne se charge pas, on revient à la
// pochette générée ci-dessous.
//
// Disque de démo : on n'affiche pas les vraies pochettes (droits d'auteur).
// On fabrique une pochette unique pour chaque disque :
//   - deux couleurs calculées à partir de son identifiant (toujours les mêmes) ;
//   - les initiales du titre.
// Au survol, un disque vinyle glisse hors de la pochette (animation GSAP).
//
// Props (paramètres du composant) :
//   disque : le disque à illustrer
//   taille : 'petite' | 'grande'
//   anime  : active l'effet de survol (true par défaut)
// =============================================================
import { useRef, useState } from 'react'
import { gsap, useGSAP } from '../animations/gsapSetup'
import { degradeDepuis, initialesDe } from '../utils/visuel'

export default function Pochette({ disque, taille = 'petite', anime = true }) {
  const racine = useRef(null)
  const image = disque.image || disque.thumb
  const [imageCassee, setImageCassee] = useState(null) // l'adresse d'une image qui n'a pas pu se charger

  // Couleurs et initiales dérivées de l'id et du titre (voir utils/visuel.js).
  const fond = degradeDepuis(disque.id)
  const initiales = initialesDe(disque.title)

  // contextSafe : rend les animations déclenchées par un événement
  // (survol) compatibles avec le nettoyage automatique de useGSAP.
  // Grâce à "scope", le sélecteur '.pochette__vinyle' ne cible
  // que le vinyle de CETTE pochette, pas ceux des autres cartes.
  const { contextSafe } = useGSAP({ scope: racine })

  const sortirVinyle = contextSafe(() => {
    if (!anime || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.to('.pochette__vinyle', { xPercent: 28, rotation: 90, duration: 0.5 })
  })
  const rentrerVinyle = contextSafe(() => {
    gsap.to('.pochette__vinyle', { xPercent: 0, rotation: 0, duration: 0.4 })
  })

  return (
    <div
      ref={racine}
      className={`pochette pochette--${taille}`}
      onMouseEnter={sortirVinyle}
      onMouseLeave={rentrerVinyle}
      aria-hidden="true" // purement décoratif : le titre est écrit à côté
    >
      {/* Le vinyle est placé DERRIÈRE la pochette (voir le CSS) */}
      <div className="pochette__vinyle" />
      <div className="pochette__face" style={{ background: fond }}>
        {image && imageCassee !== image ? (
          <img className="pochette__image" src={image} alt="" loading="lazy" decoding="async" onError={() => setImageCassee(image)} />
        ) : (
          <span className="pochette__initiales">{initiales}</span>
        )}
      </div>
    </div>
  )
}
