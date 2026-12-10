// La playlist d'où vient un morceau du lecteur, si je peux la modifier (la
// mienne, ou une collaborative) et qu'il y est encore. Sinon null.
import { usePlaylists } from '../context/PlaylistsContext'

export default function usePlaylistModifiable(morceau) {
  const { trouver } = usePlaylists()
  const playlist = morceau.playlistId ? trouver(morceau.playlistId) : null
  return playlist?.morceaux.some((m) => m.id === morceau.id) ? playlist : null
}
