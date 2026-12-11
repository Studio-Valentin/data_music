// =============================================================
// AccueilVisiteur.jsx — Le haut de la page d'accueil pour un visiteur
// (maquette E1) : accroche, deux boutons, visuel vinyle + pochettes,
// puis trois tuiles qui disent ce que fait Moodio.
//
// Ensuite, les PLAYLISTS PUBLIQUES DU MOMENT : celles que les membres ont
// rendues publiques (avec un profil public), les plus récentes d'abord.
// La section n'apparaît que s'il y en a.
//
// « Explorer sans compte » descend jusqu'au catalogue, affiché juste en
// dessous par la page Recherche (ancre #catalogue).
// =============================================================
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Icone from './Icone'
import CartePlaylist from './CartePlaylist'
import useChargement from '../hooks/useChargement'
import { getPlaylistsPubliques } from '../services/playlists'

const TUILES = [
  { icone: 'importer', cle: 'importer' },
  { icone: 'playlist', cle: 'enchainer' },
  { icone: 'abonnes', cle: 'diggers' },
]

// Pochettes décoratives (formes simples, comme dans le kit)
function PochetteDeco({ forme, className }) {
  return (
    <span className={`accueil__pochette accueil__pochette--${forme} ${className}`}>
      <span className="accueil__forme" />
    </span>
  )
}

export default function AccueilVisiteur() {
  const { t } = useTranslation()
  // En cas de panne, la section disparaît simplement : elle est secondaire,
  // et le catalogue juste en dessous signale déjà les erreurs.
  const { donnees: publiques } = useChargement(() => getPlaylistsPubliques(8), [])

  // Descend au catalogue et y place le focus (clavier, lecteur d'écran).
  function explorer(e) {
    e.preventDefault()
    const cible = document.getElementById('catalogue')
    const doux = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    cible?.scrollIntoView({ behavior: doux ? 'smooth' : 'auto', block: 'start' })
    cible?.focus({ preventScroll: true })
  }

  return (
    <div className="accueil">
      <section className="accueil__hero" aria-labelledby="accueil-titre">
        <div className="accueil__texte">
          <span className="accueil__etiquette">
            <span className="accueil__point" aria-hidden="true" />
            {t('accueil.etiquette')}
          </span>
          <h1 id="accueil-titre" className="accueil__titre">
            {t('accueil.titre')}
          </h1>
          <p className="accueil__intro">{t('accueil.intro')}</p>
          <div className="accueil__boutons">
            <Link to="/connexion?mode=inscription" className="btn btn--plein btn--grand">
              {t('nav.inscription')}
            </Link>
            <a href="#catalogue" className="btn btn--grand" onClick={explorer}>
              {t('accueil.explorer')}
            </a>
          </div>
        </div>

        {/* Visuel : un vinyle qui sort de deux pochettes. Purement décoratif. */}
        <div className="accueil__visuel" aria-hidden="true">
          <span className="accueil__vinyle">
            <span className="accueil__rond" />
          </span>
          <PochetteDeco forme="rond" className="accueil__pochette--1" />
          <PochetteDeco forme="carre" className="accueil__pochette--2" />
        </div>
      </section>

      <ul className="accueil__tuiles">
        {TUILES.map((tuile) => (
          <li key={tuile.cle} className="accueil__tuile">
            <Icone nom={tuile.icone} taille={24} />
            <h2 className="accueil__tuile-titre">{t(`accueil.tuiles.${tuile.cle}.titre`)}</h2>
            <p className="accueil__tuile-texte">{t(`accueil.tuiles.${tuile.cle}.texte`)}</p>
          </li>
        ))}
      </ul>

      {publiques?.length > 0 && (
        <section className="accueil__publiques" aria-labelledby="accueil-publiques">
          <h2 id="accueil-publiques" className="page__titre-section">
            {t('accueil.publiques')}
          </h2>
          <ul className="grille-playlists">
            {publiques.map((p) => (
              <CartePlaylist key={p.id} playlist={p} auteur={p.auteur.username} />
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
