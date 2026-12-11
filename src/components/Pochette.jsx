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
//
// Pas d'animation au survol : c'est le bouton ▶ posé dessus (BoutonEcoute)
// qui apparaît, sur les cartes comme sur la fiche du disque.
//
// Props (paramètres du composant) :
//   disque : le disque à illustrer
//   taille : 'petite' | 'grande'
// =============================================================
import { useState } from 'react'
import { degradeDepuis, initialesDe } from '../utils/visuel'

export default function Pochette({ disque, taille = 'petite' }) {
  const image = disque.image || disque.thumb
  const [imageCassee, setImageCassee] = useState(null) // l'adresse d'une image qui n'a pas pu se charger

  // Couleurs et initiales dérivées de l'id et du titre (voir utils/visuel.js).
  const fond = degradeDepuis(disque.id)
  const initiales = initialesDe(disque.title)

  return (
    <div
      className={`pochette pochette--${taille}`}
      aria-hidden="true" // purement décoratif : le titre est écrit à côté
    >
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
