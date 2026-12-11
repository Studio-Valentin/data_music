// =============================================================
// NoteEtoiles.jsx — Notation de 1 à 5 étoiles.
//
// Accessibilité : les étoiles sont de vrais boutons radio
// (navigables au clavier avec les flèches, lus par les lecteurs d'écran).
// Visuellement, on cache le rond du bouton radio et on affiche une étoile.
// Cliquer sur l'étoile déjà choisie retire la note.
// GSAP fait "pulser" l'étoile cliquée.
// =============================================================
import { useId, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { gsap, useGSAP } from '../animations/gsapSetup'
import Icone from './Icone'

export default function NoteEtoiles({ note, onNoter }) {
  const { t } = useTranslation()
  const nom = useId() // identifiant unique pour grouper les 5 boutons radio
  const conteneur = useRef(null)
  const { contextSafe } = useGSAP({ scope: conteneur })

  const pulser = contextSafe((cible) => {
    gsap.fromTo(cible, { scale: 1.6 }, { scale: 1, duration: 0.4, ease: 'back.out(2)' })
  })

  function choisir(valeur, evenement) {
    pulser(evenement.currentTarget.nextSibling) // l'étoile visible après l'input
    onNoter(valeur === note ? 0 : valeur)
  }

  return (
    <fieldset ref={conteneur} className="etoiles">
      <legend className="visuellement-cache">{t('note.legende')}</legend>
      {[1, 2, 3, 4, 5].map((valeur) => (
        <label key={valeur} className="etoiles__etoile" title={t('note.etoiles', { count: valeur })}>
          <input
            type="radio"
            name={nom}
            value={valeur}
            checked={note === valeur}
            onChange={() => {}}
            onClick={(e) => choisir(valeur, e)}
            className="visuellement-cache"
          />
          <span aria-hidden="true" className={valeur <= note ? 'pleine' : ''}>
            <Icone nom={valeur <= note ? 'etoilePleine' : 'etoile'} taille={22} />
          </span>
          <span className="visuellement-cache">{t('note.etoiles', { count: valeur })}</span>
        </label>
      ))}
    </fieldset>
  )
}
