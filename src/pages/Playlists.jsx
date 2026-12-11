// =============================================================
// Playlists.jsx — Mes playlists (/playlists, réservée aux membres).
//
// - Bouton « Nouvelle playlist » : on la nomme, puis on arrive dessus
// - Bouton « Importer » : playlist YouTube ou bibliothèque rekordbox
// - Une carte par playlist : couverture, nom, nombre de morceaux,
//   public / privé, nombre d'abonnés, et ▶ pour l'écouter directement
// Ordre des sections :
//   1. mes playlists créées dans Moodio (ou importées de YouTube), et au même
//      niveau, les playlists collaboratives (d'autres membres m'y ont invité :
//      leur carte indique « @auteur ») ;
//   2. les playlists que je suis ;
//   3. mes playlists importées de rekordbox (souvent nombreuses : à la fin).
// =============================================================

import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { usePlaylists } from '../context/PlaylistsContext'
import useApparition from '../animations/useApparition'
import CouverturePlaylist from '../components/CouverturePlaylist'
import BoutonEcoute from '../components/BoutonEcoute'
import Chargement from '../components/Chargement'
import { useAuth } from '../context/AuthContext'
import { getPlaylistsSuivies, nePlusSuivrePlaylist } from '../services/social'
import useChargement from '../hooks/useChargement'
import { signalerErreur } from '../utils/signaler'
import Icone from '../components/Icone'

// Une carte de playlist ; "auteur" : affiché pour la playlist d'un autre membre
function CartePlaylist({ playlist: p, auteur }) {
  const { t } = useTranslation()
  return (
    <li data-anim className="carte-playlist">
      <div className="carte-playlist__visuel">
        <CouverturePlaylist playlist={p} />
        <BoutonEcoute morceaux={p.morceaux} titre={p.nom} playlistId={p.id} />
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
        {t('playlists.nbMorceaux', { count: p.morceaux.length })}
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
export default function Playlists() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { playlists: toutes, chargement, creer } = usePlaylists()
  // Première grille : mes playlists Moodio et les collaboratives, mêlées (dans
  // l'ordre du service : la plus récemment modifiée d'abord). Les playlists
  // rekordbox (les miennes) ont leur section, à la fin.
  const rekordbox = toutes.filter((p) => !p.collaborative && p.origine === 'rekordbox')
  const moodio = toutes.filter((p) => !rekordbox.includes(p))
  const [nom, setNom] = useState(null) // null = formulaire fermé
  const [erreur, setErreur] = useState('')
  const { utilisateur } = useAuth()
  const [version, setVersion] = useState(0)
  const { donnees: suivies } = useChargement(() => getPlaylistsSuivies(), [utilisateur?.id, version])
  const conteneur = useApparition([chargement, toutes.length, Boolean(suivies)])
  async function arreter(id) {
    try {
      await nePlusSuivrePlaylist(id)
    } catch (e) {
      signalerErreur(e.message)
    }
    setVersion((v) => v + 1)
  }

  async function creerPlaylist(e) {
    e.preventDefault()
    setErreur('')
    try {
      const playlist = await creer(nom)
      navigate(`/playlist/${playlist.id}`)
    } catch (err) {
      setErreur(t(err.message))
    }
  }

  return (
    <section ref={conteneur} className="page">
      <header className="page__entete profil__entete">
        <div>
          <h1 data-anim>
            {t('playlists.titre')} <span className="badge">{toutes.length}</span>
          </h1>
          <p data-anim className="page__intro">
            {t('playlists.intro')}
          </p>
        </div>
        <div data-anim className="playlists__actions">
          <button type="button" className="btn btn--plein" onClick={() => setNom('')} aria-expanded={nom !== null}>
            <Icone nom="ajouter" taille={18} />
            {t('playlists.nouvelle')}
          </button>
          <Link to="/playlists/importer" className="btn">
            {t('playlists.import.bouton')}
          </Link>
        </div>
      </header>

      {nom !== null && (
        <form className="formulaire playlists__creation" onSubmit={creerPlaylist} noValidate>
          <label className="champ">
            <span>{t('playlists.nom')}</span>
            {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
            <input autoFocus type="text" maxLength={60} placeholder={t('playlists.nomPlaceholder')} value={nom} onChange={(e) => setNom(e.target.value)} />
          </label>
          {erreur && (
            <p className="message message--erreur" role="alert">
              {erreur}
            </p>
          )}
          <div className="profil__actions">
            <button type="submit" className="btn btn--plein" disabled={!nom.trim()}>
              {t('playlists.creer')}
            </button>
            <button type="button" className="btn btn--lien" onClick={() => setNom(null)}>
              {t('commun.annuler')}
            </button>
          </div>
        </form>
      )}

      {chargement ? (
        <Chargement />
      ) : toutes.length === 0 ? (
        <p className="etat-vide">{t('playlists.vide')}</p>
      ) : moodio.length === 0 ? null : (
        <ul className="grille-playlists">
          {moodio.map((p) => (
            <CartePlaylist key={p.id} playlist={p} auteur={p.collaborative ? p.auteur?.username : undefined} />
          ))}
        </ul>
      )}

      {/* Playlists d'autres membres que je suis (lecture seule, synchronisées) */}
      {suivies?.length > 0 && (
        <>
          <h2 data-anim className="playlists__suivies">
            {t('social.suivies.titre')} <span className="badge">{suivies.length}</span>
          </h2>
          <ul className="grille-playlists">
            {suivies.map((p) =>
              p.disponible ? (
                <CartePlaylist key={p.id} playlist={p} auteur={p.auteur.username} />
              ) : (
                <li key={p.id} data-anim className="carte-playlist">
                  <span className="couverture couverture--moyenne carte-playlist__indisponible" aria-hidden="true">
                    <Icone nom="prive" taille={28} />
                  </span>
                  <p className="carte-playlist__nom">{t('social.suivies.indisponible')}</p>
                  <p className="carte__meta">
                    @{p.auteur.username} · {t('social.suivies.indisponibleTexte')}
                  </p>
                  <button type="button" className="btn btn--petit" onClick={() => arreter(p.id)}>
                    {t('social.nePlusSuivre')}
                  </button>
                </li>
              ),
            )}
          </ul>
        </>
      )}

      {/* Mes playlists importées de rekordbox */}
      {rekordbox.length > 0 && (
        <>
          <h2 data-anim className="playlists__suivies">
            {t('playlists.rekordbox.titre')} <span className="badge">{rekordbox.length}</span>
          </h2>
          <ul className="grille-playlists">
            {rekordbox.map((p) => (
              <CartePlaylist key={p.id} playlist={p} />
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
