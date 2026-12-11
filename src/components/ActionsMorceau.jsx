// =============================================================
// ActionsMorceau.jsx — Les boutons à côté d'un titre, dans le lecteur.
//
//   +          ajouter ce morceau à une playlist, ou en créer une avec lui
//              (tout membre connecté, quelle que soit la source du morceau) ;
//   corbeille  le supprimer de la playlist en cours d'écoute : seulement si
//              c'est la mienne, ou une playlist à laquelle je collabore.
// =============================================================
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import { useConfirmation } from '../context/ConfirmationContext'
import { useLecteur } from '../context/LecteurContext'
import { usePlaylists } from '../context/PlaylistsContext'
import usePlaylistModifiable from '../hooks/usePlaylistModifiable'
import { morceauSeul } from '../utils/morceaux'
import { signalerErreur } from '../utils/signaler'
import MenuPlaylist from './MenuPlaylist'
import Icone from './Icone'

export default function ActionsMorceau({ morceau }) {
  const { t } = useTranslation()
  const confirmer = useConfirmation()
  const { utilisateur } = useAuth()
  const { retirerMorceau } = usePlaylists()
  const { retirerEntree } = useLecteur()
  const playlist = usePlaylistModifiable(morceau)

  if (!utilisateur) return null // visiteur : pas de playlists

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

  return (
    <>
      <MenuPlaylist flottant morceaux={[morceauSeul(morceau)]} titre={morceau.titre} />
      {playlist && (
        <button
          type="button"
          className="lecteur__bouton lecteur__corbeille"
          onClick={supprimer}
          aria-label={t('lecteur.supprimerDeLaPlaylist', { titre: morceau.titre, nom: playlist.nom })}
          title={t('lecteur.supprimerDeLaPlaylistCourt', { nom: playlist.nom })}
        >
          <Icone nom="supprimer" />
        </button>
      )}
    </>
  )
}
