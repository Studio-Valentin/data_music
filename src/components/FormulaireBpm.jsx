// =============================================================
// FormulaireBpm.jsx — Corriger le BPM et la tonalité d'un morceau
// (auteur et collaborateurs d'une playlist).
//
// S'ouvre depuis le menu ⋯ de la ligne, sous celle-ci. Échap ou
// « Annuler » le referme sans rien changer ; `fermer` rend alors le
// focus au menu de la ligne (la page s'en charge).
// =============================================================
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TONALITES, nomDeNote } from '../utils/tonalite'
import Icone from './Icone'

export default function FormulaireBpm({ morceau, onModifier, fermer }) {
  const { t } = useTranslation()
  const [saisie, setSaisie] = useState({ bpm: morceau.bpm ? String(morceau.bpm) : '', tonalite: morceau.tonalite ?? '' })
  const [erreur, setErreur] = useState('')

  async function enregistrer(e) {
    e.preventDefault()
    const valeur = saisie.bpm.trim() === '' ? null : Number(saisie.bpm.replace(',', '.'))
    if (valeur !== null && !(valeur >= 20 && valeur <= 999)) return setErreur(t('playlist.bpm.erreurs.bpm'))
    try {
      await onModifier({ bpm: valeur, tonalite: saisie.tonalite || null })
      fermer()
    } catch (err) {
      setErreur(t(err.message))
    }
  }

  return (
    <form className="bpm-form" onSubmit={enregistrer} onKeyDown={(e) => e.key === 'Escape' && fermer()} noValidate>
      <span className="bpm-form__titre">{t('playlist.bpm.titreFormulaire', { titre: morceau.titre })}</span>
      <input
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
        type="text"
        inputMode="decimal"
        aria-label="BPM"
        placeholder="BPM"
        value={saisie.bpm}
        onChange={(e) => setSaisie({ ...saisie, bpm: e.target.value })}
      />
      <select aria-label={t('filtres.criteres.tonalite')} value={saisie.tonalite} onChange={(e) => setSaisie({ ...saisie, tonalite: e.target.value })}>
        <option value="">—</option>
        {TONALITES.map((c) => (
          <option key={c} value={c}>
            {c} ({nomDeNote(c)})
          </option>
        ))}
      </select>
      <button type="submit" className="btn btn--petit btn--plein">
        <Icone nom="valider" taille={16} />
        {t('commun.enregistrer')}
      </button>
      <button type="button" className="btn btn--petit btn--tertiaire" onClick={fermer}>
        {t('commun.annuler')}
      </button>
      {erreur && (
        <small className="bpm-form__erreur" role="alert">
          {erreur}
        </small>
      )}
    </form>
  )
}
