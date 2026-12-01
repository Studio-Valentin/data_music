// =============================================================
// FicheLabel.jsx — Page d'un label : /label/:id
// Toute la mise en page est dans le composant commun FicheEntite.
// =============================================================
import { useParams } from 'react-router-dom'
import { getLabel, getDisquesLabel } from '../services/catalogue'
import FicheEntite from '../components/FicheEntite'

export default function FicheLabel() {
  const { id } = useParams()
  return <FicheEntite type="label" id={id} chargerEntite={getLabel} chargerDisques={getDisquesLabel} />
}
