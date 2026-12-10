// =============================================================
// CarteDisque.jsx — Carte d'un disque dans une grille de résultats.
// Toute la carte est un lien vers la fiche du disque, sauf le gros
// bouton ▶ centré sur la pochette : il écoute le disque sans quitter la page.
// "enfants" (children) permet d'ajouter du contenu en bas de carte,
// par exemple la note ou des actions dans le profil.
// =============================================================
import { Link } from 'react-router-dom'
import Pochette from './Pochette'
import BoutonsListe from './BoutonsListe'
import BoutonEcoute from './BoutonEcoute'

export default function CarteDisque({ disque, children, avecBoutons = true }) {
  return (
    <article className="carte" data-anim>
      <Link to={`/disque/${disque.id}`} className="carte__lien">
        <Pochette disque={disque} />
        <div className="carte__infos">
          <h3 className="carte__titre">{disque.title}</h3>
          <p className="carte__artiste">{disque.artists.map((a) => a.name).join(', ')}</p>
          <p className="carte__meta">
            {/* Un disque Discogs n'a pas toujours de label ni d'année connus */}
            {[disque.labels[0]?.name, disque.year, disque.format].filter(Boolean).join(' · ')}
          </p>
        </div>
      </Link>
      {/* Hors du lien (un bouton ne peut pas être dans un lien) : posé sur la pochette par le CSS */}
      <span className="carte__ecoute">
        <BoutonEcoute disque={disque} />
      </span>
      {avecBoutons && <BoutonsListe idDisque={disque.id} compact />}
      {children}
    </article>
  )
}
