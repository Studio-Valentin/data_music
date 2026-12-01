// =============================================================
// Playlists.jsx — Mes playlists (/playlists, réservée aux membres).
//
// - Bouton « Nouvelle playlist » : on la nomme, puis on arrive dessus
// - Bouton « Importer » (YouTube, rekordbox) : prévu à l'étape 5
// - Une carte par playlist : couverture, nom, nombre de morceaux,
//   public / privé, et ▶ pour l'écouter directement
// =============================================================
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { usePlaylists } from '../context/PlaylistsContext'
import { useLecteur } from '../context/LecteurContext'
import useApparition from '../animations/useApparition'
import CouverturePlaylist from '../components/CouverturePlaylist'
import Chargement from '../components/Chargement'

export default function Playlists() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { playlists, chargement, creer } = usePlaylists()
  const lecteur = useLecteur()
  const [nom, setNom] = useState(null) // null = formulaire fermé
  const [erreur, setErreur] = useState('')
  const conteneur = useApparition([chargement, playlists.length])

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
          {/* Imports YouTube et rekordbox : étape 5 de la feuille de route */}
          <button type="button" className="btn" disabled title={t('playlists.import.bientot')}>
            {t('playlists.import.bouton')} <span className="badge">{t('commun.bientot')}</span>
          </button>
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
      ) : (
        <ul className="grille-playlists">
          {playlists.map((p) => (
            <li key={p.id} data-anim className="carte-playlist">
              <div className="carte-playlist__visuel">
                <CouverturePlaylist playlist={p} />
                {p.morceaux.length > 0 && (
                  <button type="button" className="carte-playlist__jouer" onClick={() => lecteur.lire(p.morceaux)} aria-label={t('lecteur.ecouterTitre', { titre: p.nom })}>
                    ▶
                  </button>
                )}
              </div>
              <Link to={`/playlist/${p.id}`} className="carte-playlist__nom">
                {p.nom}
              </Link>
              <p className="carte__meta">
                {t('playlists.nbMorceaux', { count: p.morceaux.length })} · {p.estPublique ? t('playlists.publique') : `🔒 ${t('playlists.privee')}`}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
