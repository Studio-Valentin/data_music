// =============================================================
// FicheArtiste.jsx — Page d'un artiste : /artiste/:id
// Toute la mise en page est dans le composant commun FicheEntite.
// =============================================================
import { useParams } from 'react-router-dom'
import { getArtiste, getDisquesArtiste } from '../services/catalogue'
import FicheEntite from '../components/FicheEntite'

export default function FicheArtiste() {
  const { id } = useParams()
  return <FicheEntite type="artiste" id={id} chargerEntite={getArtiste} chargerDisques={getDisquesArtiste} />
}
