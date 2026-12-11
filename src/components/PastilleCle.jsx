// =============================================================
// PastilleCle.jsx — La tonalité d'un morceau en notation Camelot (« 8A »).
//
// Kit B3 : la roue Camelot est la SEULE couleur décorative de Moodio.
// Chaque numéro (1 à 12) a sa teinte, comme sur la roue : 8 rouge,
// 9 orange, 10 jaune… 4 bleu. A (mineur) et B (majeur) d'un même
// numéro partagent la teinte : ce sont des voisines sur la roue.
// La couleur n'est jamais seule : le texte « 8A » est toujours écrit
// (lisible par tous, y compris sans distinguer les couleurs).
// Les nuances (fond pâle, point foncé) sont dans composants.css.
// =============================================================
import { nomDeNote, teinteCamelot } from '../utils/tonalite'

export default function PastilleCle({ cle }) {
  if (!cle) return null
  return (
    // title : le nom de la note (« Am ») au survol, pour qui lit la notation classique
    <span className="pastille-cle" style={{ '--teinte': teinteCamelot(cle) }} title={nomDeNote(cle)}>
      <span className="pastille-cle__point" aria-hidden="true" />
      {cle}
    </span>
  )
}
