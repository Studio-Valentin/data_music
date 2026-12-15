// =============================================================
// Avatar.jsx — Photo de profil ronde d'un utilisateur.
//
// - S'il a ajouté une photo : on l'affiche.
// - Sinon : l'icône « profil » (silhouette) sur fond gris, la même pour
//   tous. Elle est décorative : le username est toujours écrit à côté.
// - prive (facultatif) : un petit cadenas posé en bas à droite de la photo
//   signale un profil privé. Il remplace la mention « 🔒 Privé » écrite à
//   côté du nom ; les lecteurs d'écran entendent « Profil privé ».
// Props : utilisateur, taille ('petite' 24px | 'moyenne' 48px | 'grande' 112px), prive
// =============================================================
import { useTranslation } from 'react-i18next'
import Icone from './Icone'

export default function Avatar({ utilisateur, taille = 'moyenne', prive = false }) {
  const { t } = useTranslation()
  const classe = `avatar avatar--${taille}`
  const image = utilisateur.photo ? (
    // alt="" : l'image est décorative, le username est toujours écrit à côté
    <img className={classe} src={utilisateur.photo} alt="" />
  ) : (
    <span className={`${classe} avatar--defaut`} aria-hidden="true">
      <Icone nom="profil" />
    </span>
  )
  if (!prive) return image
  return (
    <span className={`avatar-cadre avatar-cadre--${taille}`}>
      {image}
      <span className="avatar__cadenas">
        <Icone nom="prive" />
        <span className="visuellement-cache">{t('social.profilPriveCourt')}</span>
      </span>
    </span>
  )
}
