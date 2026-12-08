// =============================================================
// Avatar.jsx — Photo de profil ronde d'un utilisateur.
//
// - S'il a ajouté une photo : on l'affiche.
// - Sinon : un rond coloré avec la première lettre du username
//   (mêmes couleurs générées que les pochettes, voir utils/visuel.js).
// Props : utilisateur, taille ('petite' 28px | 'moyenne' 48px | 'grande' 112px)
// =============================================================
import { degradeDepuis } from '../utils/visuel'

export default function Avatar({ utilisateur, taille = 'moyenne' }) {
  const classe = `avatar avatar--${taille}`
  if (utilisateur.photo) {
    // alt="" : l'image est décorative, le username est toujours écrit à côté
    return <img className={classe} src={utilisateur.photo} alt="" />
  }
  const nom = utilisateur.username ?? utilisateur.email
  return (
    <span className={classe} style={{ background: degradeDepuis(utilisateur.id ?? utilisateur.username) }} aria-hidden="true">
      {nom[0].toUpperCase()}
    </span>
  )
}
