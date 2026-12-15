// =============================================================
// Tracklist.jsx — Tableau des morceaux d'un disque (maquette E3).
//
// Colonnes : Face (A1, B2… : la face et l'ordre sur le vinyle),
// Écoute (▶ / ⏸), Titre, Durée quand Discogs la connaît (sinon la
// colonne n'est pas affichée), et en bout de ligne le « + » pour ajouter
// le morceau à une playlist, comme dans le tableau d'une playlist, et
// l'icône « partager » (lien vers cette fiche, morceau signalé).
//
// Lien partagé (/disque/123?morceau=B2) : la ligne du morceau est mise en
// avant (bordure d'accent) et amenée au milieu de l'écran à l'arrivée.
//
// Un vrai <table> : les lecteurs d'écran annoncent la colonne de chaque
// cellule (« Durée, 5:31 ») et permettent de parcourir le tableau.
// Le titre de chaque ligne est un <th scope="row"> : c'est lui qui
// nomme la ligne. Le morceau en cours est mis en avant (fond gris,
// égaliseur animé, aria-current).
// =============================================================
import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useLecteur } from '../context/LecteurContext'
import { morceauxDuDisque } from '../utils/morceaux'
import Egaliseur from './Egaliseur'
import MenuPlaylist from './MenuPlaylist'
import BoutonPartager from './BoutonPartager'
import Icone from './Icone'

export default function Tracklist({ disque }) {
  const { t } = useTranslation()
  const lecteur = useLecteur()
  const morceaux = morceauxDuDisque(disque)
  const durees = disque.tracklist.map((p) => p.duration)
  const avecDurees = durees.some(Boolean)
  const [params] = useSearchParams()
  const signale = params.get('morceau') // position du morceau partagé (ex. « B2 »)

  // Arrivée par un lien partagé : on amène la ligne du morceau sous les yeux.
  useEffect(() => {
    if (!signale) return
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    document.querySelector('.tableau__ligne--signalee')?.scrollIntoView({ block: 'center', behavior: reduit ? 'auto' : 'smooth' })
  }, [signale, disque.id])

  return (
    <section className="bloc" aria-labelledby="titre-morceaux">
      <h2 id="titre-morceaux" className="bloc__titre">
        {t('disque.tracklist')}
      </h2>
      <div className="tableau">
        <table className="tableau__table tableau--disque">
          <thead>
            <tr>
              <th scope="col" className="tableau__face">{t('tableau.face')}</th>
              <th scope="col" className="tableau__ecoute">{t('tableau.ecoute')}</th>
              <th scope="col">{t('tableau.titre')}</th>
              {avecDurees && <th scope="col" className="tableau__duree">{t('tableau.duree')}</th>}
              <th scope="col" className="tableau__actions">
                <span className="visuellement-cache">{t('tableau.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {morceaux.map((m, i) => {
              const enCours = lecteur.estEnCours(m.id)
              const joue = enCours && lecteur.etat === 'lecture'
              return (
                <tr
                  key={m.id}
                  className={[enCours && 'tableau__ligne--active', signale && m.position === signale && 'tableau__ligne--signalee'].filter(Boolean).join(' ') || undefined}
                  aria-current={enCours ? 'true' : undefined}
                >
                  <td className="tableau__face tableau__mono">{m.position}</td>
                  <td className="tableau__ecoute">
                    <button
                      type="button"
                      className="btn btn--icone btn--tertiaire btn--petit"
                      onClick={() => (enCours ? lecteur.basculer() : lecteur.lire(morceaux, i))}
                      aria-label={joue ? t('lecteur.pauseTitre', { titre: m.titre }) : t('lecteur.ecouterTitre', { titre: m.titre })}
                    >
                      <Icone nom={joue ? 'pause' : 'lecture'} taille={18} />
                    </button>
                  </td>
                  <th scope="row" className="tableau__titre">
                    {enCours && <Egaliseur actif={joue} />}
                    {m.titre}
                    {/* Téléphone : la colonne Durée est masquée, la durée passe sous le titre */}
                    {durees[i] && <span className="tableau__sous-titre tableau__mono tableau__mobile">{durees[i]}</span>}
                  </th>
                  {avecDurees && <td className="tableau__duree tableau__mono">{durees[i] || '—'}</td>}
                  <td className="tableau__actions">
                    <span className="tableau__boutons">
                      <MenuPlaylist morceaux={[m]} titre={m.titre} />
                      <BoutonPartager morceau={m} />
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
