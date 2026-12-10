// =============================================================
// Playlists.jsx — Mes playlists (/playlists, réservée aux membres).
//
// - Bouton « Nouvelle playlist » : on la nomme, puis on arrive dessus
// - Bouton « Importer » (YouTube, rekordbox) : prévu à l'étape 5
// - Une carte par playlist : couverture, nom, nombre de morceaux,
//   public / privé, nombre d'abonnés, et ▶ pour l'écouter directement
// Ordre des sections :
//   1. mes playlists créées dans Moodio (ou importées de YouTube) ;
//   2. les playlists collaboratives (d'autres membres m'y ont invité) ;
//   3. les playlists que je suis ;
//   4. mes playlists importées de rekordbox (souvent nombreuses : à la fin).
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

// Une carte de playlist ; "auteur" : affiché pour la playlist d'un autre membre
function CartePlaylist({ playlist: p, auteur }) {
  const { t } = useTranslation()
  return (
    <li data-anim className="carte-playlist">
      <div className="carte-playlist__visuel">
        <CouverturePlaylist playlist={p} />
        <BoutonEcoute morceaux={p.morceaux} titre={p.nom} />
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
        {!auteur && ` · ${p.estPublique ? t('playlists.publique') : `🔒 ${t('playlists.privee')}`}`}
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
  // Les miennes d'un côté ; celles où d'autres membres m'ont invité de l'autre
  const playlists = toutes.filter((p) => !p.collaborative)
  const moodio = playlists.filter((p) => p.origine !== 'rekordbox')
  const rekordbox = playlists.filter((p) => p.origine === 'rekordbox')
  const collaboratives = toutes.filter((p) => p.collaborative)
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
            {t('playlists.titre')} <span className="badge">{playlists.length}</span>
          </h1>
          <p data-anim className="page__intro">
            {t('playlists.intro')}
          </p>
        </div>
        <div data-anim className="playlists__actions">
          <button type="button" className="btn btn--plein" onClick={() => setNom('')} aria-expanded={nom !== null}>
            ＋ {t('playlists.nouvelle')}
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
      ) : playlists.length === 0 ? (
        <p className="etat-vide">{t('playlists.vide')}</p>
      ) : moodio.length === 0 ? null : (
        <ul className="grille-playlists">
          {moodio.map((p) => (
            <CartePlaylist key={p.id} playlist={p} />
          ))}
        </ul>
      )}

      {/* Playlists d'autres membres auxquelles je collabore (je peux y ajouter des morceaux) */}
      {collaboratives.length > 0 && (
        <>
          <h2 data-anim className="playlists__suivies">
            {t('playlists.collaboratives.titre')} <span className="badge">{collaboratives.length}</span>
          </h2>
          <p data-anim className="note-bas">
            {t('playlists.collaboratives.intro')}
          </p>
          <ul className="grille-playlists">
            {collaboratives.map((p) => (
              <CartePlaylist key={p.id} playlist={p} auteur={p.auteur?.username} />
            ))}
          </ul>
        </>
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
                    🔒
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
