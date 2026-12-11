// =============================================================
// Tracklist.jsx — Liste des morceaux d'un disque.
// La "position" (A1, B2…) indique la face et l'ordre sur le vinyle.
//
// Sur chaque morceau :
//   ▶  écoute le disque à partir de ce morceau (⏸ si c'est celui qui joue)
//   +  ajoute le morceau à une de mes playlists
// Le morceau en cours de lecture est mis en avant (égaliseur animé).
// =============================================================
import { useTranslation } from 'react-i18next'
import { useLecteur } from '../context/LecteurContext'
import { morceauxDuDisque } from '../utils/morceaux'
import Egaliseur from './Egaliseur'
import MenuPlaylist from './MenuPlaylist'
import Icone from './Icone'

export default function Tracklist({ disque }) {
  const { t } = useTranslation()
  const lecteur = useLecteur()
  const morceaux = morceauxDuDisque(disque)

  return (
    <section className="bloc">
      <h2>{t('disque.tracklist')}</h2>
      <ol className="tracklist">
        {morceaux.map((m, i) => {
          const enCours = lecteur.estEnCours(m.id)
          const joue = enCours && lecteur.etat === 'lecture'
          return (
            <li key={m.id} className={`tracklist__ligne ${enCours ? 'tracklist__ligne--active' : ''}`} aria-current={enCours ? 'true' : undefined} data-anim>
              <button
                type="button"
                className="tracklist__jouer"
                onClick={() => (enCours ? lecteur.basculer() : lecteur.lire(morceaux, i))}
                aria-label={joue ? t('lecteur.pauseTitre', { titre: m.titre }) : t('lecteur.ecouterTitre', { titre: m.titre })}
              >
                {/* Au survol, l'icône ▶ remplace la position (comme sur les lecteurs de musique) */}
                <span className="tracklist__position">{enCours ? <Egaliseur actif={joue} /> : m.position}</span>
                <span className="tracklist__icone" aria-hidden="true">
                  <Icone nom={joue ? 'pause' : 'lecture'} taille={18} />
                </span>
              </button>
              <span className="tracklist__titre">{m.titre}</span>
              <MenuPlaylist morceaux={[m]} titre={m.titre} />
            </li>
          )
        })}
      </ol>
    </section>
  )
}
