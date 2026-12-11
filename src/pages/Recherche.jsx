// =============================================================
// Recherche.jsx — Page d'accueil et de résultats de recherche.
//
// Tout est piloté par l'adresse : /?q=daft&style=House&style=Acid+House
//   1. On lit la recherche "q" dans l'URL ;
//   2. on demande les disques correspondants au service catalogue ;
//   3. on applique les filtres et le tri choisis ;
//   4. on affiche la grille.
// =============================================================
import { useTranslation } from 'react-i18next'
import { rechercherDisques } from '../services/catalogue'
import useChargement from '../hooks/useChargement'
import useFiltresUrl from '../hooks/useFiltresUrl'
import useApparition from '../animations/useApparition'
import { appliquerFiltres, extraireOptions, trier } from '../utils/filtres'
import PanneauFiltres from '../components/PanneauFiltres'
import GrilleDisques from '../components/GrilleDisques'
import Chargement from '../components/Chargement'
import EtatErreur from '../components/EtatErreur'
import AccueilVisiteur from '../components/AccueilVisiteur'
import { useAuth } from '../context/AuthContext'

export default function Recherche() {
  const { t } = useTranslation()
  const { filtres, modifier, reinitialiser } = useFiltresUrl()
  const q = filtres.q
  const { utilisateur } = useAuth()
  // Visiteur sur l'accueil (sans recherche) : la présentation de Moodio d'abord
  const presentation = !utilisateur && !q

  // Nouvelle recherche à chaque changement de "q".
  const { donnees: resultats, chargement, erreur, recharger } = useChargement(() => rechercherDisques(q), [q])

  const disques = resultats ?? []
  const options = extraireOptions(disques, filtres) // choix proposés dans les filtres, avec leur nombre
  const affiches = trier(appliquerFiltres(disques, filtres), filtres.tri)

  // Rejoue l'animation d'apparition quand la liste affichée change.
  const conteneur = useApparition([chargement, affiches.length, filtres.tri])

  return (
    <section ref={conteneur} className="page">
      {presentation && <AccueilVisiteur />}

      {/* id + tabIndex : cible du bouton « Explorer sans compte » */}
      <header id="catalogue" tabIndex={-1} className="page__entete">
        {/* Sous la présentation, le titre du catalogue devient un h2 */}
        {presentation ? (
          <h2 data-anim className="page__titre-section">{t('recherche.titreAccueil')}</h2>
        ) : (
          <h1 data-anim>{q ? t('recherche.resultatsPour', { q }) : t('recherche.titreAccueil')}</h1>
        )}
        {!q && <p data-anim className="page__intro">{t('recherche.introAccueil')}</p>}
        {!chargement && !erreur && (
          <p className="page__compte" aria-live="polite">
            {t('recherche.nombre', { count: affiches.length })}
          </p>
        )}
      </header>

      <div className="mise-en-page-filtres">
        <PanneauFiltres options={options} filtres={filtres} modifier={modifier} reinitialiser={reinitialiser} />
        {/* Une panne ne doit pas ressembler à « 0 disque » */}
        {erreur ? <EtatErreur erreur={erreur} recharger={recharger} /> : chargement ? <Chargement /> : <GrilleDisques disques={affiches} />}
      </div>
    </section>
  )
}
