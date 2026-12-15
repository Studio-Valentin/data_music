// =============================================================
// Avatar.jsx — Photo de profil ronde d'un utilisateur.
//
// - S'il a ajouté une photo : on l'affiche.
// - Sinon : l'icône « profil » (silhouette) sur fond gris, la même pour
//   tous. Elle est décorative : le username est toujours écrit à côté.
// Props : utilisateur, taille ('petite' 24px | 'moyenne' 48px | 'grande' 112px)
// =============================================================
import Icone from './Icone'

export default function Avatar({ utilisateur, taille = 'moyenne' }) {
  const classe = `avatar avatar--${taille}`
  if (utilisateur.photo) {
    // alt="" : l'image est décorative, le username est toujours écrit à côté
    return <img className={classe} src={utilisateur.photo} alt="" />
  }
  return (
    <span className={`${classe} avatar--defaut`} aria-hidden="true">
      <Icone nom="profil" />
    </span>
  )
}
