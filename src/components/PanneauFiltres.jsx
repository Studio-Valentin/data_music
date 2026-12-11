// =============================================================
// PanneauFiltres.jsx — Filtres + tri d'une liste de disques (ou de morceaux).
//
// Props :
//   options  : choix possibles et leur nombre (calculés par extraireOptions)
//   filtres  : valeurs actuellement choisies
//   modifier : fonction appelée quand l'utilisateur change un filtre
//   reinitialiser : efface tous les filtres
//   criteres : liste des filtres à afficher (tous par défaut)
//   tris     : tris proposés
//
// Les filtres sont cumulatifs : chaque critère est une liste de cases à
// cocher, on peut en cocher plusieurs (ex. Style : House + Acid House).
// Les choix actifs sont rappelés en haut sous forme d'étiquettes « ✕ ».
//
// Sur mobile, le panneau est replié dans un <details> (ouvrable au toucher).
// =============================================================
import { Fragment, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CRITERES, TRIS, choisis, filtresActifs } from '../utils/filtres'
import { normaliser } from '../utils/texte'
import { grouperParGenre } from '../data/genres'
import { nomDeNote } from '../utils/tonalite'
import Icone from './Icone'

// Au-delà de ce nombre de choix, on ajoute un champ de recherche dans la liste.
const SEUIL_RECHERCHE = 8
// Critères « entre un minimum et un maximum » (bpmMin, bpmMax, anneeMin, anneeMax)
const PLAGES = ['bpm', 'annee']

// ---------- Un critère : liste de cases à cocher ----------
function FiltreMultiple({ critere, options, valeurs, basculer }) {
  const { t } = useTranslation()
  const [recherche, setRecherche] = useState('')
  const idTitre = useId()
  const libelle = t(`filtres.criteres.${critere}`)

  // Recherche dans la liste (sans tenir compte des accents ni des majuscules)
  const visibles = recherche ? options.filter((o) => normaliser(o.valeur).includes(normaliser(recherche))) : options
  // Les styles sont rangés par genre ; les autres critères forment un seul groupe.
  const groupes = critere === 'style' ? grouperParGenre(visibles) : [{ genre: undefined, options: visibles }]

  return (
    <details className="filtre-multi" open={valeurs.length > 0 || critere === 'genre' || critere === 'style'}>
      <summary className="filtre-multi__titre" id={idTitre}>
        {libelle}
        {valeurs.length > 0 && <span className="badge badge--accent">{valeurs.length}</span>}
      </summary>

      {options.length > SEUIL_RECHERCHE && (
        <input
          type="search"
          className="filtre-multi__recherche"
          placeholder={t('filtres.chercher', { critere: libelle.toLowerCase() })}
          aria-label={t('filtres.chercher', { critere: libelle.toLowerCase() })}
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
        />
      )}

      <div className="filtre-multi__liste" role="group" aria-labelledby={idTitre}>
        {groupes.map(({ genre, options: liste }) => (
          <div key={genre ?? 'tous'} className="filtre-multi__groupe">
            {genre !== undefined && <p className="filtre-multi__genre">{genre ?? t('filtres.autres')}</p>}
            {liste.map(({ valeur, nombre }) => (
              <label key={valeur} className="case">
                <input type="checkbox" checked={valeurs.includes(valeur)} onChange={() => basculer(critere, valeur)} />
                <span className="case__libelle">{critere === 'tonalite' ? `${valeur} (${nomDeNote(valeur)})` : valeur}</span>
                <span className="case__nombre">{nombre}</span>
              </label>
            ))}
          </div>
        ))}
        {visibles.length === 0 && <p className="note-bas">{t('filtres.aucunChoix')}</p>}
      </div>
    </details>
  )
}

export default function PanneauFiltres({
  options,
  filtres,
  modifier,
  reinitialiser,
  criteres = CRITERES,
  tris = TRIS,
}) {
  const { t } = useTranslation()

  // Ouvert par défaut sur grand écran, replié sur mobile (pour voir les résultats d'abord).
  // La valeur n'est lue qu'au premier affichage ; ensuite l'utilisateur ouvre/ferme librement.
  const [ouvertAuDepart] = useState(() => window.matchMedia('(min-width: 900px)').matches)

  // Coche ou décoche un choix : on l'ajoute à la liste du critère, ou on l'en retire.
  function basculer(critere, valeur) {
    const actuels = choisis(filtres, critere)
    modifier({ [critere]: actuels.includes(valeur) ? actuels.filter((v) => v !== valeur) : [...actuels, valeur] })
  }

  // Tous les choix actifs, pour les étiquettes du haut
  const actifs = criteres.flatMap((critere) => choisis(filtres, critere).map((valeur) => ({ critere, valeur })))
  const nbActifs = actifs.length + PLAGES.filter((p) => filtres[`${p}Min`] || filtres[`${p}Max`]).length

  return (
    <details className="filtres" open={ouvertAuDepart}>
      <summary className="filtres__titre">
        {t('filtres.titre')}
        {nbActifs > 0 && <span className="badge badge--accent">{nbActifs}</span>}
      </summary>

      <div className="filtres__champs">
        {/* Choix actifs : un clic sur l'étiquette retire le filtre */}
        {filtresActifs(filtres) && (
          <div className="filtres__actifs">
            <ul className="puces" aria-label={t('filtres.actifs')}>
              {actifs.map(({ critere, valeur }) => (
                <li key={`${critere}:${valeur}`}>
                  <button type="button" className="puce" onClick={() => basculer(critere, valeur)} aria-label={t('filtres.retirer', { valeur })}>
                    {valeur} <Icone nom="fermer" taille={14} />
                  </button>
                </li>
              ))}
              {PLAGES.filter((p) => filtres[`${p}Min`] || filtres[`${p}Max`]).map((p) => (
                <li key={p}>
                  <button type="button" className="puce" onClick={() => modifier({ [`${p}Min`]: '', [`${p}Max`]: '' })} aria-label={t('filtres.retirer', { valeur: t(`filtres.plages.${p}.titre`) })}>
                    {p === 'bpm' && 'BPM '}
                    {filtres[`${p}Min`] || '…'}–{filtres[`${p}Max`] || '…'} <Icone nom="fermer" taille={14} />
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="btn btn--lien" onClick={() => reinitialiser()}>
              {t('filtres.reinitialiser')}
            </button>
          </div>
        )}

        {/* Tri */}
        <label className="champ">
          <span>{t('filtres.trierPar')}</span>
          <select value={filtres.tri} onChange={(e) => modifier({ tri: e.target.value })}>
            {tris.map((tri) => (
              <option key={tri} value={tri === 'pertinence' ? '' : tri}>
                {t(`filtres.tris.${tri}`)}
              </option>
            ))}
          </select>
        </label>

        {/* Un groupe de cases par critère (genre, style, format…) */}
        {criteres
          .filter((critere) => options[critere].length > 0)
          .map((critere) => (
            <FiltreMultiple key={critere} critere={critere} options={options[critere]} valeurs={choisis(filtres, critere)} basculer={basculer} />
          ))}

        {/* Minimum et maximum : BPM (morceaux importés) et période */}
        {PLAGES.filter((p) => options[`${p}Min`] || filtres[`${p}Min`] || filtres[`${p}Max`]).map((p) => (
          <fieldset key={p} className="champ champ--annees">
            <legend>{t(`filtres.plages.${p}.titre`)}</legend>
            {['Min', 'Max'].map((borne) => (
              <Fragment key={borne}>
                {borne === 'Max' && <span aria-hidden="true">–</span>}
                <input
                  type="number"
                  inputMode="numeric"
                  aria-label={t(`filtres.plages.${p}.${borne}`)}
                  placeholder={String(options[p + borne] ?? '')}
                  value={filtres[p + borne]}
                  onChange={(e) => modifier({ [p + borne]: e.target.value })}
                />
              </Fragment>
            ))}
          </fieldset>
        ))}
      </div>
    </details>
  )
}
