// =============================================================
// Fenetre.jsx — Fenêtre (« modale ») réutilisable.
//
// Un <dialog> natif ouvert avec showModal(), comme la fenêtre de
// confirmation : le navigateur garde le focus clavier DANS la fenêtre,
// rend la page derrière inerte, et rend le focus au bouton d'origine à la
// fermeture. On ferme avec la croix, Échap ou un clic sur le fond assombri.
//
// Props :
//   ouverte  : true pour l'afficher
//   onFermer : appelée pour la fermer (le parent repasse ouverte à false)
//   titre    : titre de la fenêtre (le dialogue est nommé par lui)
//   children : contenu ; pied : boutons du bas (facultatif)
// Sur mobile, la fenêtre est en HAUT de l'écran (le clavier du téléphone
// ne la cache pas) ; centrée à partir de 768 px.
// Elle est placée directement dans <body> (« portail ») : ouverte depuis le
// lecteur, elle n'hérite ni de ses styles ni de ses gestes (balayages).
// Props facultatives : classe (classe CSS en plus), pied comme ci-dessus.
// =============================================================
import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import Icone from './Icone'

export default function Fenetre({ ouverte, onFermer, titre, children, pied, classe = '' }) {
  const { t } = useTranslation()
  const dialogue = useRef(null)
  const idTitre = useId()

  // Le dialogue suit "ouverte" (showModal / close)
  useEffect(() => {
    const d = dialogue.current
    if (ouverte && !d.open) {
      d.showModal()
      // Un champ marqué data-autofocus reçoit le curseur (sinon : la croix)
      d.querySelector('[data-autofocus]')?.focus()
    }
    if (!ouverte && d.open) d.close()
  }, [ouverte])

  return createPortal(
    <dialog
      ref={dialogue}
      className={`fenetre ${classe}`}
      aria-labelledby={idTitre}
      // Échap : on laisse le parent décider (il repasse ouverte à false)
      onCancel={(e) => {
        e.preventDefault()
        onFermer()
      }}
      // Clic sur le fond assombri : la cible est le <dialog> lui-même
      onClick={(e) => e.target === dialogue.current && onFermer()}
    >
      {ouverte && (
        <div className="fenetre__boite">
          <header className="fenetre__entete">
            <h2 id={idTitre} className="fenetre__titre">
              {titre}
            </h2>
            <button type="button" className="btn btn--icone btn--tertiaire" onClick={onFermer} aria-label={t('commun.fermer')} title={t('commun.fermer')}>
              <Icone nom="fermer" />
            </button>
          </header>
          <div className="fenetre__corps">{children}</div>
          {pied && <div className="fenetre__pied">{pied}</div>}
        </div>
      )}
    </dialog>,
    document.body,
  )
}
