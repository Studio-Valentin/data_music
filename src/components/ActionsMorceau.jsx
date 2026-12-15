// =============================================================
// ActionsMorceau.jsx — Les boutons à côté d'un titre, dans le lecteur.
//
// Morceau en cours (sous la progression), dans cet ordre :
//   partager   le lien du morceau (tout le monde, visiteurs compris) ;
//   +          ajouter ce morceau à une playlist, ou en créer une avec lui
//              (tout membre connecté, quelle que soit la source du morceau) ;
//   ⋯          « Supprimer de la playlist » : seulement si le morceau vient
//              d'une playlist à moi, ou à laquelle je collabore. La
//              suppression est rangée dans ce menu, comme dans le tableau
//              d'une playlist, pour ne pas la déclencher par mégarde.
//
// Ligne de la file d'attente (dansLaFile) : + et un menu ⋯ qui réunit
// Partager, Retirer de la file d'attente (sauf le morceau en cours) et
// Supprimer de la playlist.
// =============================================================
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import { useConfirmation } from '../context/ConfirmationContext'
import { useLecteur } from '../context/LecteurContext'
import { usePlaylists } from '../context/PlaylistsContext'
import usePlaylistModifiable from '../hooks/usePlaylistModifiable'
import { morceauSeul } from '../utils/morceaux'
import { lienMorceau, partagerMorceau } from '../utils/partage'
import { signalerErreur } from '../utils/signaler'
import MenuPlaylist from './MenuPlaylist'
import MenuActions from './MenuActions'
import BoutonPartager from './BoutonPartager'

export default function ActionsMorceau({ morceau, dansLaFile = false, retirer = null }) {
  const { t } = useTranslation()
  const confirmer = useConfirmation()
  const { utilisateur } = useAuth()
  const { retirerMorceau } = usePlaylists()
  const { retirerEntree } = useLecteur()
  const playlist = usePlaylistModifiable(morceau)

  async function supprimer() {
    // La suppression est définitive : on la fait confirmer
    if (!(await confirmer({ titre: t('lecteur.confirmerSuppression', { titre: morceau.titre, nom: playlist.nom }), action: t('commun.supprimer'), danger: true }))) return
    try {
      await retirerMorceau(playlist.id, morceau.id)
      retirerEntree(morceau.cleFile)
    } catch (err) {
      signalerErreur(err.message)
    }
  }

  // Les actions du menu ⋯, dans l'ordre affiché
  const actions = [
    dansLaFile && lienMorceau(morceau) && { cle: 'partager', libelle: t('partage.morceauCourt'), icone: 'partager', onChoisir: () => partagerMorceau(morceau) },
    dansLaFile && retirer && { cle: 'retirer', libelle: t('lecteur.retirerDeLaFileCourt'), icone: 'fermer', onChoisir: retirer },
    utilisateur &&
      playlist && {
        cle: 'supprimer',
        libelle: t('lecteur.supprimerDeLaPlaylistCourt', { nom: playlist.nom }),
        icone: 'supprimer',
        danger: true,
        separe: dansLaFile,
        onChoisir: supprimer,
      },
  ].filter(Boolean)

  return (
    <>
      {/* Visiteur : pas de playlists, donc pas de + */}
      {/* Ordre : partager, +, ⋯ (dans la file, partager est rangé dans le ⋯) */}
      {!dansLaFile && <BoutonPartager morceau={morceau} className="lecteur__bouton" taille={20} />}
      {utilisateur && <MenuPlaylist flottant morceaux={[morceauSeul(morceau)]} titre={morceau.titre} />}
      {actions.length > 0 && <MenuActions flottant classeBouton="lecteur__bouton" libelle={t('lecteur.actionsMorceau', { titre: morceau.titre })} actions={actions} />}
    </>
  )
}
