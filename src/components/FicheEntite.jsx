// =============================================================
// FicheEntite.jsx — Modèle commun aux fiches Artiste et Label.
//
// Les deux pages ont la même structure :
//   en-tête (nom, description) + discographie filtrable.
// Plutôt que d'écrire deux fois le même code, on crée un seul
// composant qui reçoit en paramètres les fonctions de chargement.
//
// Props :
//   type          : 'artiste' ou 'label' (pour les textes)
//   id            : identifiant lu dans l'adresse
//   chargerEntite : fonction qui renvoie l'artiste ou le label
//   chargerDisques: fonction qui renvoie ses disques
// =============================================================
import { useTranslation } from 'react-i18next'
import useChargement from '../hooks/useChargement'
import useFiltresUrl from '../hooks/useFiltresUrl'
import useApparition from '../animations/useApparition'
import { appliquerFiltres, extraireOptions, trier } from '../utils/filtres'
import PanneauFiltres from './PanneauFiltres'
import GrilleDisques from './GrilleDisques'
import Chargement from './Chargement'
import Icone from './Icone'
import EtatErreur from './EtatErreur'

// Tris proposés dans une discographie (du plus récent au plus ancien par défaut).
const TRIS_DISCO = ['anneeDesc', 'anneeAsc', 'titre']

export default function FicheEntite({ type, id, chargerEntite, chargerDisques }) {
  const { t, i18n } = useTranslation()
  const { filtres, modifier, reinitialiser } = useFiltresUrl()

  const { donnees: entite, chargement, erreur, recharger } = useChargement(() => chargerEntite(id), [id])
  const { donnees: disques, erreur: erreurDisques, recharger: rechargerDisques } = useChargement(() => chargerDisques(id), [id])

  const tri = filtres.tri || 'anneeDesc'
  const liste = disques ?? []
  const affiches = trier(appliquerFiltres(liste, filtres), tri)
  const conteneur = useApparition([chargement, affiches.length, tri])

  if (chargement) return <Chargement />
  if (erreur) return <EtatErreur erreur={erreur} recharger={recharger} />
  if (!entite) return <p className="etat-vide">{t(`${type}.introuvable`)}</p>

  // Démo : description en français et en anglais. Discogs : un seul texte, en anglais.
  const description = typeof entite.profile === 'string' ? entite.profile : (entite.profile?.[i18n.language] ?? entite.profile?.fr)

  return (
    <section ref={conteneur} className="page">
      <header className="page__entete entite">
        <span data-anim className="entite__type">
          {t(`${type}.type`)}
        </span>
        <h1 data-anim>{entite.name}</h1>
        {description && (
          <p data-anim className="page__intro entite__description">
            {description}
          </p>
        )}
        {entite.discogs && (
          <p data-anim className="note-bas">
            <a href={entite.discogs} target="_blank" rel="noreferrer">
              {t('catalogue.voirSurDiscogs')} <Icone nom="externe" taille={14} className="icone-texte" />
            </a>
          </p>
        )}
      </header>

      <h2 data-anim>
        {t('discographie.titre')} <span className="page__compte">({t('recherche.nombre', { count: affiches.length })})</span>
      </h2>

      <div className="mise-en-page-filtres">
        <PanneauFiltres
          options={extraireOptions(liste, filtres)}
          filtres={{ ...filtres, tri }}
          modifier={modifier}
          reinitialiser={reinitialiser}
          criteres={type === 'label' ? ['genre', 'style', 'format', 'artiste'] : ['genre', 'style', 'format', 'label']}
          tris={TRIS_DISCO}
        />
        {erreurDisques ? <EtatErreur erreur={erreurDisques} recharger={rechargerDisques} /> : <GrilleDisques disques={affiches} />}
      </div>
    </section>
  )
}
