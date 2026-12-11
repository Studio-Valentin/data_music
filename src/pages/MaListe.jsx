// =============================================================
// MaListe.jsx — Page "Collection" ou "Wantlist" (réservée aux membres).
//
// Une seule page pour les deux listes : la route donne la liste à afficher
// (<MaListe liste="collection" /> ou <MaListe liste="wantlist" />).
// - Filtres et tri, comme sur la page de recherche
// - Collection : notation par étoiles
// - Wantlist : bouton "Je l'ai acheté" qui déplace le disque vers la collection
// - « Importer depuis Discogs » : la collection et / ou la wantlist publiques
//   d'un compte Discogs (voir components/ImportDiscogs.jsx)
// =============================================================
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useListes } from '../context/ListesContext'
import { getDisques } from '../services/catalogue'
import useChargement from '../hooks/useChargement'
import useFiltresUrl from '../hooks/useFiltresUrl'
import useApparition from '../animations/useApparition'
import { TRIS, appliquerFiltres, extraireOptions, trier } from '../utils/filtres'
import PanneauFiltres from '../components/PanneauFiltres'
import GrilleDisques from '../components/GrilleDisques'
import NoteEtoiles from '../components/NoteEtoiles'
import Chargement from '../components/Chargement'
import ImportDiscogs from '../components/ImportDiscogs'
import EtatErreur from '../components/EtatErreur'

export default function MaListe({ liste }) {
  const { t } = useTranslation()
  const listes = useListes()
  const { filtres, modifier, reinitialiser } = useFiltresUrl()

  const entrees = listes[liste] // [{ id, note, ajouteLe }, …]

  // On récupère les fiches complètes des disques de la liste.
  // La clé "ids" change dès qu'un disque est ajouté ou retiré → rechargement.
  const ids = entrees.map((e) => e.id)
  const { donnees, chargement, erreur, recharger } = useChargement(() => getDisques(ids), [ids.join(',')])
  // On ne garde que les disques encore présents (évite un "flash" après un retrait).
  const disques = (donnees ?? []).filter((d) => ids.includes(d.id))

  // Tris : ceux de base + "par note" dans la collection + "date d'ajout".
  const dateAjout = (d) => entrees.find((e) => e.id === d.id)?.ajouteLe ?? ''
  const trisDisponibles = ['ajout', ...TRIS.filter((x) => x !== 'pertinence'), ...(liste === 'collection' ? ['note'] : [])]
  const tri = filtres.tri || 'ajout'
  const affiches = trier(appliquerFiltres(disques, filtres), tri, {
    ajout: (a, b) => dateAjout(b).localeCompare(dateAjout(a)),
    note: (a, b) => listes.noteDe(b.id) - listes.noteDe(a.id),
  })

  const conteneur = useApparition([liste, chargement, affiches.length, tri])

  // Contenu ajouté sous chaque carte selon la liste.
  function extra(disque) {
    if (liste === 'collection') {
      return <NoteEtoiles note={listes.noteDe(disque.id)} onNoter={(n) => listes.noter(disque.id, n)} />
    }
    return (
      <button type="button" className="btn btn--petit btn--plein" onClick={() => listes.deplacerVersCollection(disque.id)}>
        {t('profil.achete')}
      </button>
    )
  }

  return (
    <section ref={conteneur} className="page">
      <header className="page__entete profil__entete">
        <div>
          {/* Bascule Collection / Wantlist : sur mobile, c'est le seul accès à
              la Wantlist (l'onglet du bas mène à la Collection). Ce sont des
              liens (chaque liste a son adresse) ; aria-current marque l'actif. */}
          <nav className="segment" aria-label={t('nav.listes')}>
            {['collection', 'wantlist'].map((nom) => (
              <Link key={nom} to={`/${nom}`} className="segment__option" aria-current={nom === liste ? 'page' : undefined}>
                {t(`listes.noms.${nom}`)}
              </Link>
            ))}
          </nav>
          <h1 data-anim>
            {t(`listes.noms.${liste}`)} <span className="badge">{entrees.length}</span>
          </h1>
          <p data-anim className="page__intro">
            {t(`profil.intro.${liste}`)}
          </p>
        </div>
        <ImportDiscogs liste={liste} />
      </header>

      <PanneauFiltres
        options={extraireOptions(disques, filtres)}
        filtres={{ ...filtres, tri }}
        modifier={modifier}
        reinitialiser={reinitialiser}
        tris={trisDisponibles}
        nombre={affiches.length}
        compte={t('filtres.resultats', { count: affiches.length })}
      >
        {erreur ? (
          <EtatErreur erreur={erreur} recharger={recharger} />
        ) : chargement && disques.length === 0 && entrees.length > 0 ? (
          <Chargement />
        ) : (
          <GrilleDisques disques={affiches} rendreExtra={extra} messageVide={t(`profil.vide.${liste}`)} />
        )}
      </PanneauFiltres>
    </section>
  )
}
