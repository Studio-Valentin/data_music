// =============================================================
// BadgeBpm.jsx — BPM et tonalité d'un morceau, modifiables par l'auteur.
//
// - Lecture : « 124 · 8A » ; l'info-bulle dit d'où vient l'information.
// - Auteur de la playlist : un clic ouvre un petit formulaire.
// =============================================================
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TONALITES, nomDeNote } from '../utils/tonalite'
import Icone from './Icone'

export default function BadgeBpm({ morceau, onModifier }) {
  const { t, i18n } = useTranslation()
  const [saisie, setSaisie] = useState(null) // null = fermé, sinon { bpm, tonalite }
  const [erreur, setErreur] = useState('')
  const { bpm, tonalite, sourceBpm } = morceau

  async function enregistrer(e) {
    e.preventDefault()
    const valeur = saisie.bpm.trim() === '' ? null : Number(saisie.bpm.replace(',', '.'))
    if (valeur !== null && !(valeur >= 20 && valeur <= 999)) return setErreur(t('playlist.bpm.erreurs.bpm'))
    try {
      await onModifier({ bpm: valeur, tonalite: saisie.tonalite || null })
      setSaisie(null)
    } catch (err) {
      setErreur(t(err.message))
    }
  }

  if (saisie) {
    return (
      <form className="bpm-form" onSubmit={enregistrer} noValidate>
        <input
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
          type="text"
          inputMode="decimal"
          aria-label="BPM"
          placeholder="BPM"
          value={saisie.bpm}
          onChange={(e) => setSaisie({ ...saisie, bpm: e.target.value })}
          onKeyDown={(e) => e.key === 'Escape' && setSaisie(null)}
        />
        <select aria-label={t('filtres.criteres.tonalite')} value={saisie.tonalite} onChange={(e) => setSaisie({ ...saisie, tonalite: e.target.value })}>
          <option value="">—</option>
          {TONALITES.map((c) => (
            <option key={c} value={c}>
              {c} ({nomDeNote(c)})
            </option>
          ))}
        </select>
        <button type="submit" className="btn btn--petit btn--plein" aria-label={t('commun.enregistrer')}>
          <Icone nom="valider" taille={16} />
        </button>
        <button type="button" className="btn btn--petit" aria-label={t('commun.annuler')} onClick={() => setSaisie(null)}>
          <Icone nom="fermer" taille={16} />
        </button>
        {erreur && (
          <small className="bpm-form__erreur" role="alert">
            {erreur}
          </small>
        )}
      </form>
    )
  }

  const texte = [bpm && bpm.toLocaleString(i18n.language, { maximumFractionDigits: 1 }), tonalite].filter(Boolean).join(' · ')
  if (!onModifier) return texte ? <span className="bpm" title={sourceBpm ? t(`playlist.bpm.sources.${sourceBpm}`) : undefined}>{texte}</span> : null
  return (
    <button
      type="button"
      className={`bpm bpm--bouton ${texte ? '' : 'bpm--vide'}`}
      title={sourceBpm ? t(`playlist.bpm.sources.${sourceBpm}`) : undefined}
      aria-label={t('playlist.bpm.modifier', { titre: morceau.titre, valeur: texte || '—' })}
      onClick={() => {
        setErreur('')
        setSaisie({ bpm: bpm ? String(bpm) : '', tonalite: tonalite ?? '' })
      }}
    >
      {texte || '+ BPM'}
    </button>
  )
}
