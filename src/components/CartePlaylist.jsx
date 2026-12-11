// =============================================================
// CartePlaylist.jsx — Une carte de playlist : couverture, nom, auteur,
// nombre de morceaux, public / privé, abonnés.
//
// Props :
//   playlist : la playlist. Si elle porte `nbMorceaux`, c'est un aperçu
//              (playlists publiques de l'accueil) : `morceaux` ne contient
//              que les premiers, pour la couverture.
//   auteur   : username affiché pour la playlist d'un autre membre ; sans
//              lui, la carte indique « Publique » ou « Privée » (les miennes).
// =============================================================
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import CouverturePlaylist from './CouverturePlaylist'
import BoutonEcoute from './BoutonEcoute'
import Icone from './Icone'

export default function CartePlaylist({ playlist: p, auteur }) {
  const { t } = useTranslation()
  const complete = p.nbMorceaux === undefined
  const nombre = p.nbMorceaux ?? p.morceaux.length
  return (
    <li data-anim className="carte-playlist">
      <div className="carte-playlist__visuel">
        <CouverturePlaylist playlist={p} />
        {/* Le bouton d'écoute joue p.morceaux : seulement si la carte a TOUTE
            la liste (une playlist publique de l'accueil n'en a que 4). */}
        {complete && <BoutonEcoute morceaux={p.morceaux} titre={p.nom} playlistId={p.id} />}
      </div>
      <Link to={`/playlist/${p.id}`} className="carte-playlist__nom">
        {p.nom}
      </Link>
      <p className="carte__meta">
        {auteur && (
          <>
            <Link to={`/u/${auteur}`}>@{auteur}</Link> ·{' '}
          </>
        )}
        {t('playlists.nbMorceaux', { count: nombre })}
        {p.origine === 'youtube' && ' · YouTube'}
        {!auteur && (
          <>
            {' · '}
            {p.estPublique ? t('playlists.publique') : (
              <>
                <Icone nom="prive" taille={14} className="icone-texte" /> {t('playlists.privee')}
              </>
            )}
          </>
        )}
        {p.collaborateurs?.length > 0 && ` · ${t('playlist.collaborateurs.type')}`}
        {p.abonnes > 0 && ` · ${t('playlist.abonnes', { count: p.abonnes })}`}
      </p>
    </li>
  )
}
