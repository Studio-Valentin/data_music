// =============================================================
// ImportDiscogs.jsx — « Importer depuis Discogs » (pages Collection et Wantlist).
//
// Le membre donne son nom d'utilisateur Discogs et choisit quoi importer.
// Le serveur lit la collection et / ou la wantlist PUBLIQUES de ce compte,
// page par page, et ajoute les disques à ses listes Moodio, sans doublon.
// La note donnée sur Discogs est reprise, sauf si le disque a déjà une
// note dans Moodio.
//
// Une grosse collection prend un peu de temps (Discogs limite le nombre
// de demandes par minute) : l'import tourne sur le serveur, et on vient
// voir où il en est toutes les 1,5 seconde.
// =============================================================
import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useListes } from '../context/ListesContext'
import { etatCatalogue, lancerImportDiscogs, suivreImportDiscogs } from '../services/catalogue'
import useChargement from '../hooks/useChargement'
import { lire, ecrire } from '../utils/stockage'

const LISTES = ['collection', 'wantlist']
const INTERVALLE = 1500

export default function ImportDiscogs({ liste }) {
  const { t } = useTranslation()
  const listes = useListes()
  const id = useId()
  const { donnees: etat } = useChargement(() => etatCatalogue(), [])
  const disponible = Boolean(etat?.discogs)

  const [ouvert, setOuvert] = useState(false)
  const [pseudo, setPseudo] = useState(() => lire('pseudoDiscogs', ''))
  const [choisies, setChoisies] = useState([liste])
  const [suivi, setSuivi] = useState(null) // ce que le serveur dit de l'import en cours
  const [erreur, setErreur] = useState('')
  const minuteur = useRef(null)
  useEffect(() => () => clearTimeout(minuteur.current), [])

  const enCours = suivi?.etat === 'en_cours'

  async function suivre() {
    try {
      const r = await suivreImportDiscogs()
      setSuivi(r)
      if (r.etat === 'en_cours') minuteur.current = setTimeout(suivre, INTERVALLE)
      else if (r.etat === 'fini') listes.recharger()
      else if (r.etat === 'erreur') setErreur(t(r.erreur, { defaultValue: t('erreurs.serveur') }))
    } catch (e) {
      setErreur(t(e.message))
      setSuivi(null)
    }
  }

  async function lancer(e) {
    e.preventDefault()
    setErreur('')
    const nom = pseudo.trim()
    ecrire('pseudoDiscogs', nom) // proposé à nouveau la prochaine fois
    try {
      setSuivi(await lancerImportDiscogs(nom, choisies))
      minuteur.current = setTimeout(suivre, INTERVALLE)
    } catch (err) {
      setErreur(t(err.message))
    }
  }

  const basculer = (l) => setChoisies((c) => (c.includes(l) ? c.filter((x) => x !== l) : [...c, l]))

  if (!disponible) {
    return (
      <button data-anim type="button" className="btn" disabled title={t('discogs.indisponible')}>
        {t('profil.import.bouton')}
      </button>
    )
  }

  return (
    <div className="import-discogs">
      <button data-anim type="button" className="btn" aria-expanded={ouvert} aria-controls={id} onClick={() => setOuvert(!ouvert)}>
        {t('profil.import.bouton')}
      </button>

      {ouvert && (
        <form id={id} className="import-discogs__panneau" onSubmit={lancer}>
          <label className="champ">
            <span>{t('discogs.pseudo')}</span>
            <input
              type="text"
              value={pseudo}
              onChange={(e) => setPseudo(e.target.value)}
              maxLength={64}
              autoComplete="off"
              spellCheck={false}
              disabled={enCours}
              required
            />
          </label>
          <fieldset className="import-discogs__listes" disabled={enCours}>
            <legend className="visuellement-cache">{t('discogs.quoi')}</legend>
            {LISTES.map((l) => (
              <label key={l} className="case">
                <input type="checkbox" checked={choisies.includes(l)} onChange={() => basculer(l)} />
                <span className="case__libelle">{t(`listes.noms.${l}`)}</span>
              </label>
            ))}
          </fieldset>
          <p className="note-bas">{t('discogs.public')}</p>
          <button type="submit" className="btn btn--plein" disabled={enCours || !pseudo.trim() || !choisies.length}>
            {enCours ? t('discogs.enCours', { count: suivi.pages }) : t('discogs.importer')}
          </button>

          {/* Résultat, lu par les lecteurs d'écran */}
          <div aria-live="polite">
            {suivi?.etat === 'fini' && (
              <p className="message message--succes">
                {LISTES.filter((l) => suivi.bilan[l])
                  .map((l) => t(`discogs.bilan.${l}`, { count: suivi.bilan[l].ajoutes, trouves: suivi.bilan[l].trouves }))
                  .join(' ')}
              </p>
            )}
            {erreur && (
              <p className="message message--erreur" role="alert">
                {erreur}
              </p>
            )}
          </div>
        </form>
      )}
    </div>
  )
}
