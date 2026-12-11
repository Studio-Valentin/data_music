// =============================================================
// PanneauFiltres.jsx — Filtres, choix actifs et tri d'une liste de
// disques ou de morceaux (maquettes E2 et K7). Il ENVELOPPE la liste :
//
//   <PanneauFiltres options={…} filtres={…} modifier={…} reinitialiser={…}
//                   nombre={affiches.length} compte="128 disques">
//     <GrilleDisques disques={affiches} />
//   </PanneauFiltres>
//
// Deux présentations :
//   - mode « colonne » (par défaut) : sur ordinateur (≥ 1024 px), les
//     filtres forment une colonne à gauche des résultats ;
//   - sur mobile et tablette, ou en mode « feuille » (page playlist, où le
//     tableau a besoin de toute la largeur) : un bouton « Filtres » ouvre
//     une FEUILLE qui monte du bas. C'est un <dialog> natif ouvert en
//     modale : le focus y reste, Échap la ferme, et le focus revient
//     ensuite sur le bouton (le navigateur s'en charge).
//
// Au-dessus des résultats : le nombre de résultats, les choix actifs en
// pastilles noires (un clic retire le filtre), « Tout effacer », le tri.
//
// Les filtres sont cumulatifs : plusieurs choix d'un même critère
// s'additionnent (Style : House + Acid House). Chaque choix affiche son
// nombre de résultats ; les choix sans résultat ne sont pas proposés
// (voir extraireOptions dans utils/filtres.js). Tout est dans l'adresse
// de la page (useFiltresUrl) : un lien partagé garde les filtres.
//
// Props en plus des filtres :
//   nombre  : nombre de résultats affichés (bouton « Voir 128 résultats ») ;
//   compte  : le même, en texte (« 128 disques ») ;
//   mode    : 'colonne' | 'feuille' ;
//   outils  : éléments ajoutés en tête de barre (ex. « Filtrer les morceaux ») ;
//   resume  : texte à droite de la barre (ex. résumé de l'ordre smart).
// =============================================================
import { Fragment, useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CRITERES, TRIS, choisis, filtresActifs } from '../utils/filtres'
import { normaliser } from '../utils/texte'
import { grouperParGenre } from '../data/genres'
import { nomDeNote, teinteCamelot } from '../utils/tonalite'
import useEcranLarge from '../hooks/useEcranLarge'
import Icone from './Icone'

// Choix montrés d'emblée dans un long critère (les plus fréquents, et
// ceux déjà cochés) ; « Afficher les N choix » montre le reste.
const LIMITE = 8
// Liste complète plus longue que ça : un champ pour y chercher.
const SEUIL_RECHERCHE = 12
// Critères « entre un minimum et un maximum » (bpmMin, bpmMax, anneeMin, anneeMax)
const PLAGES = ['bpm', 'annee']
// Sections ouvertes d'emblée (les autres s'ouvrent si un choix y est fait).
const OUVERTES = ['genre', 'style', 'tonalite', 'bpm']

// ---------- Une section repliable : titre, nombre de choix, chevron ----------
function Section({ titre, nombre, ouverteAuDepart, children }) {
  const { t } = useTranslation()
  const [ouverte, setOuverte] = useState(ouverteAuDepart)
  const idContenu = useId()
  return (
    <section className="filtre">
      <h3 className="filtre__titre">
        <button type="button" className="filtre__bascule" aria-expanded={ouverte} aria-controls={idContenu} onClick={() => setOuverte(!ouverte)}>
          <span className="filtre__nom">{titre}</span>
          {nombre > 0 && (
            <span className="filtre__nombre">
              {nombre}
              <span className="visuellement-cache"> {t('filtres.nbChoisis', { count: nombre })}</span>
            </span>
          )}
          <Icone nom={ouverte ? 'haut' : 'bas'} taille={18} className="filtre__chevron" />
        </button>
      </h3>
      <div id={idContenu} className="filtre__contenu" hidden={!ouverte}>
        {children}
      </div>
    </section>
  )
}

// ---------- Un critère : cases à cocher avec leur nombre ----------
function FiltreMultiple({ critere, options, valeurs, basculer }) {
  const { t } = useTranslation()
  const [tout, setTout] = useState(false)
  const [recherche, setRecherche] = useState('')
  const libelle = t(`filtres.criteres.${critere}`)
  const long = options.length > LIMITE

  let visibles = options
  if (long && !tout) {
    // Les plus fréquents, plus ceux déjà cochés, dans l'ordre alphabétique
    const gardes = new Set([...options].sort((a, b) => b.nombre - a.nombre).slice(0, LIMITE).map((o) => o.valeur))
    valeurs.forEach((v) => gardes.add(v))
    visibles = options.filter((o) => gardes.has(o.valeur))
  } else if (recherche) {
    // Recherche sans tenir compte des accents ni des majuscules
    visibles = options.filter((o) => normaliser(o.valeur).includes(normaliser(recherche)))
  }
  // Liste complète des styles : rangée par genre (sous-titres)
  const groupes = critere === 'style' && (tout || !long) ? grouperParGenre(visibles) : [{ genre: undefined, options: visibles }]

  return (
    <>
      {tout && options.length > SEUIL_RECHERCHE && (
        <input
          type="search"
          className="filtre__recherche"
          placeholder={t('filtres.chercher', { critere: libelle.toLowerCase() })}
          aria-label={t('filtres.chercher', { critere: libelle.toLowerCase() })}
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
        />
      )}
      <div className="filtre__liste" role="group" aria-label={libelle}>
        {groupes.map(({ genre, options: liste }) => (
          <div key={genre ?? 'tous'} className="filtre__groupe">
            {genre !== undefined && <p className="filtre__genre">{genre ?? t('filtres.autres')}</p>}
            {liste.map(({ valeur, nombre }) => (
              <label key={valeur} className="case">
                <input type="checkbox" checked={valeurs.includes(valeur)} onChange={() => basculer(critere, valeur)} />
                <span className="case__libelle">{valeur}</span>
                <span className="case__nombre">{nombre}</span>
              </label>
            ))}
          </div>
        ))}
        {visibles.length === 0 && <p className="note-bas">{t('filtres.aucunChoix')}</p>}
      </div>
      {long && (
        <button type="button" className="btn btn--lien filtre__plus" aria-expanded={tout} onClick={() => setTout(!tout)}>
          {tout ? t('filtres.voirMoins') : t('filtres.voirTout', { count: options.length })}
        </button>
      )}
    </>
  )
}

// ---------- Tonalité : les pastilles de la roue Camelot ----------
// Des boutons à bascule (aria-pressed) : « 8A » enfoncé = filtre actif.
function FiltreCles({ options, valeurs, basculer }) {
  const { t } = useTranslation()
  return (
    <div className="filtre__cles" role="group" aria-label={t('filtres.criteres.tonalite')}>
      {options.map(({ valeur, nombre }) => (
        <button
          key={valeur}
          type="button"
          className="pastille-cle pastille-cle--bouton"
          style={{ '--teinte': teinteCamelot(valeur) }}
          aria-pressed={valeurs.includes(valeur)}
          aria-label={t('filtres.cle', { cle: valeur, note: nomDeNote(valeur), count: nombre })}
          title={`${nomDeNote(valeur)} · ${t('filtres.nbResultats', { count: nombre })}`}
          onClick={() => basculer('tonalite', valeur)}
        >
          <span className="pastille-cle__point" aria-hidden="true" />
          {valeur}
        </button>
      ))}
    </div>
  )
}

// ---------- Minimum et maximum : BPM ou période ----------
// Deux curseurs superposés sur une même piste (le trait noir montre la
// plage choisie), et deux champs pour taper la valeur exacte.
function FiltrePlage({ plage, options, filtres, modifier }) {
  const { t } = useTranslation()
  const min = options[`${plage}Min`]
  const max = options[`${plage}Max`]
  const cleMin = `${plage}Min`
  const cleMax = `${plage}Max`
  const curseurs = min != null && max != null && max > min
  const borner = (v) => Math.min(max, Math.max(min, v))
  const bas = curseurs ? borner(Number(filtres[cleMin]) || min) : null
  const haut = curseurs ? borner(Number(filtres[cleMax]) || max) : null
  const pourcent = (v) => `${((v - min) / (max - min)) * 100}%`

  return (
    <>
      {curseurs && (
        <div className="plage" style={{ '--debut': pourcent(bas), '--fin': pourcent(haut) }}>
          <input
            type="range"
            min={min}
            max={max}
            value={bas}
            aria-label={t(`filtres.plages.${plage}.Min`)}
            // Une borne au bout de la piste = pas de filtre de ce côté
            onChange={(e) => {
              const v = Math.min(Number(e.target.value), haut)
              modifier({ [cleMin]: v <= min ? '' : String(v) })
            }}
          />
          <input
            type="range"
            min={min}
            max={max}
            value={haut}
            aria-label={t(`filtres.plages.${plage}.Max`)}
            onChange={(e) => {
              const v = Math.max(Number(e.target.value), bas)
              modifier({ [cleMax]: v >= max ? '' : String(v) })
            }}
          />
        </div>
      )}
      <div className="plage__champs">
        {['Min', 'Max'].map((borne) => (
          <Fragment key={borne}>
            {borne === 'Max' && <span aria-hidden="true">{t('filtres.a')}</span>}
            <input
              type="number"
              inputMode="numeric"
              className="plage__champ"
              aria-label={t(`filtres.plages.${plage}.${borne}`)}
              placeholder={String(options[plage + borne] ?? '')}
              value={filtres[plage + borne]}
              onChange={(e) => modifier({ [plage + borne]: e.target.value })}
            />
          </Fragment>
        ))}
      </div>
    </>
  )
}

// ---------- Toutes les sections (colonne ou feuille) ----------
function Sections({ options, filtres, modifier, criteres, basculer }) {
  const { t } = useTranslation()
  const plages = PLAGES.filter((p) => options[`${p}Min`] || filtres[`${p}Min`] || filtres[`${p}Max`])
  return (
    <div className="filtres__sections">
      {criteres
        .filter((critere) => options[critere].length > 0)
        .map((critere) => {
          const valeurs = choisis(filtres, critere)
          return (
            <Section key={critere} titre={t(`filtres.criteres.${critere}`)} nombre={valeurs.length} ouverteAuDepart={valeurs.length > 0 || OUVERTES.includes(critere)}>
              {critere === 'tonalite' ? (
                <FiltreCles options={options[critere]} valeurs={valeurs} basculer={basculer} />
              ) : (
                <FiltreMultiple critere={critere} options={options[critere]} valeurs={valeurs} basculer={basculer} />
              )}
            </Section>
          )
        })}
      {plages.map((p) => {
        const actif = Boolean(filtres[`${p}Min`] || filtres[`${p}Max`])
        return (
          <Section key={p} titre={t(`filtres.plages.${p}.titre`)} nombre={actif ? 1 : 0} ouverteAuDepart={actif || OUVERTES.includes(p)}>
            <FiltrePlage plage={p} options={options} filtres={filtres} modifier={modifier} />
          </Section>
        )
      })}
    </div>
  )
}

// ---------- La feuille qui monte du bas (mobile, tablette, mode feuille) ----------
function Feuille({ ouverte, fermer, pied, children }) {
  const { t } = useTranslation()
  const dialogue = useRef(null)
  const idTitre = useId()

  // showModal() : vraie fenêtre modale (le reste de la page devient inerte)
  useEffect(() => {
    const d = dialogue.current
    if (ouverte && !d.open) d.showModal()
    if (!ouverte && d.open) d.close()
  }, [ouverte])

  return (
    <dialog
      ref={dialogue}
      className="feuille"
      aria-labelledby={idTitre}
      onClose={fermer} // Échap, ou fermeture par le code
      // Un toucher sur le voile gris (HORS du cadre de la feuille) la ferme aussi.
      // On compare la position du doigt au cadre : un toucher dans la feuille
      // mais entre deux éléments (près de la poignée) ne doit pas la fermer.
      onClick={(e) => {
        if (e.target !== dialogue.current) return
        const cadre = dialogue.current.getBoundingClientRect()
        const dedans = e.clientX >= cadre.left && e.clientX <= cadre.right && e.clientY >= cadre.top && e.clientY <= cadre.bottom
        if (!dedans) fermer()
      }}
    >
      <div className="feuille__poignee" aria-hidden="true" />
      <div className="feuille__entete">
        <h2 id={idTitre} className="feuille__titre">
          {t('filtres.titre')}
        </h2>
        <button type="button" className="btn btn--icone btn--tertiaire" aria-label={t('commun.fermer')} onClick={fermer}>
          <Icone nom="fermer" />
        </button>
      </div>
      {/* Contenu monté seulement quand la feuille est ouverte */}
      <div className="feuille__corps">{ouverte && children}</div>
      <div className="feuille__pied">{pied}</div>
    </dialog>
  )
}

// ---------- Tri : une liste déroulante habillée en bouton ----------
function Tri({ filtres, modifier, tris }) {
  const { t } = useTranslation()
  return (
    <label className="tri">
      <Icone nom="trier" taille={18} />
      <span className="tri__prefixe">{t('filtres.trier')}</span>
      <select value={filtres.tri} onChange={(e) => modifier({ tri: e.target.value })}>
        {tris.map((tri) => (
          <option key={tri} value={tri === 'pertinence' ? '' : tri}>
            {t(`filtres.tris.${tri}`)}
          </option>
        ))}
      </select>
      <Icone nom="bas" taille={16} className="tri__chevron" />
    </label>
  )
}

export default function PanneauFiltres({
  options,
  filtres,
  modifier,
  reinitialiser,
  criteres = CRITERES,
  tris = TRIS,
  nombre,
  compte,
  mode = 'colonne',
  outils,
  resume,
  children,
}) {
  const { t } = useTranslation()
  const large = useEcranLarge()
  const colonne = mode === 'colonne' && large
  const [feuille, setFeuille] = useState(false)
  const idTitre = useId()
  const boutonFeuille = useRef(null)

  // À la fermeture, le focus revient sur « Filtres ». (Le navigateur le fait
  // d'ordinaire, mais Safari ne donne pas le focus à un bouton cliqué.)
  function fermerFeuille() {
    setFeuille(false)
    requestAnimationFrame(() => boutonFeuille.current?.focus())
  }

  // Coche ou décoche un choix : on l'ajoute à la liste du critère, ou on l'en retire.
  function basculer(critere, valeur) {
    const actuels = choisis(filtres, critere)
    modifier({ [critere]: actuels.includes(valeur) ? actuels.filter((v) => v !== valeur) : [...actuels, valeur] })
  }

  // Les choix actifs, pour les pastilles noires au-dessus des résultats
  const actifs = criteres.flatMap((critere) => choisis(filtres, critere).map((valeur) => ({ critere, valeur })))
  const plagesActives = PLAGES.filter((p) => filtres[`${p}Min`] || filtres[`${p}Max`])
  const nbActifs = actifs.length + plagesActives.length
  const actif = filtresActifs(filtres)
  const texteBorne = (p) => `${filtres[`${p}Min`] || '…'}–${filtres[`${p}Max`] || '…'}${p === 'bpm' ? ' BPM' : ''}`

  const sections = <Sections options={options} filtres={filtres} modifier={modifier} criteres={criteres} basculer={basculer} />

  return (
    <div className={`filtrage ${colonne ? 'filtrage--colonne' : 'filtrage--feuille'}`}>
      {colonne && (
        <aside className="filtres" aria-labelledby={idTitre}>
          <div className="filtres__entete">
            <h2 id={idTitre} className="filtres__titre">
              {t('filtres.titre')}
            </h2>
            {actif && (
              <button type="button" className="btn btn--lien filtres__effacer" onClick={() => reinitialiser()}>
                {t('filtres.effacer')}
              </button>
            )}
          </div>
          {sections}
        </aside>
      )}

      <div className="filtrage__resultats">
        <div className="filtrage__barre">
          <div className="filtrage__ligne filtrage__ligne--actifs">
            {outils}
            {!colonne && (
              <button ref={boutonFeuille} type="button" className="btn filtrage__ouvrir" aria-haspopup="dialog" aria-expanded={feuille} onClick={() => setFeuille(true)}>
                <Icone nom="filtre" taille={18} />
                {t('filtres.titre')}
                {nbActifs > 0 && (
                  <span className="filtrage__nombre">
                    {nbActifs}
                    <span className="visuellement-cache"> {t('filtres.nbActifs', { count: nbActifs })}</span>
                  </span>
                )}
              </button>
            )}
            {/* Le compte est écrit deux fois (place différente selon l'écran) :
                ces copies sont muettes, l'annonce vocale est plus bas. */}
            {compte && (
              <p className="filtrage__compte filtrage__compte--actifs" aria-hidden="true">
                {compte}
              </p>
            )}
            {nbActifs > 0 && (
              <ul className="puces" aria-label={t('filtres.actifs')}>
                {actifs.map(({ critere, valeur }) => (
                  <li key={`${critere}:${valeur}`}>
                    <button type="button" className="puce" onClick={() => basculer(critere, valeur)} aria-label={t('filtres.retirer', { valeur })}>
                      {valeur} <Icone nom="fermer" taille={14} />
                    </button>
                  </li>
                ))}
                {plagesActives.map((p) => (
                  <li key={p}>
                    <button
                      type="button"
                      className="puce"
                      onClick={() => modifier({ [`${p}Min`]: '', [`${p}Max`]: '' })}
                      aria-label={t('filtres.retirer', { valeur: `${t(`filtres.plages.${p}.titre`)} ${texteBorne(p)}` })}
                    >
                      {texteBorne(p)} <Icone nom="fermer" taille={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {actif && (
              <button type="button" className="btn btn--lien filtrage__effacer" onClick={() => reinitialiser()}>
                {t('filtres.toutEffacer')}
              </button>
            )}
          </div>

          <div className="filtrage__ligne filtrage__ligne--options">
            {compte && (
              <p className="filtrage__compte filtrage__compte--options" aria-hidden="true">
                {compte}
              </p>
            )}
            {tris.length > 1 && <Tri filtres={filtres} modifier={modifier} tris={tris} />}
            {resume && <div className="filtrage__resume">{resume}</div>}
          </div>
          {compte && (
            <p className="visuellement-cache" aria-live="polite">
              {compte}
            </p>
          )}
        </div>

        {children}
      </div>

      {!colonne && (
        <Feuille
          ouverte={feuille}
          fermer={fermerFeuille}
          pied={
            <>
              <button type="button" className="btn" disabled={!actif} onClick={() => reinitialiser()}>
                {t('filtres.toutEffacer')}
              </button>
              <button type="button" className="btn btn--plein" onClick={fermerFeuille}>
                {nombre === undefined ? t('filtres.voirResultats') : t('filtres.voir', { count: nombre })}
              </button>
            </>
          }
        >
          {sections}
        </Feuille>
      )}
    </div>
  )
}
