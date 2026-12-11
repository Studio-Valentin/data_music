// =============================================================
// ConfirmationContext.jsx — La fenêtre « Es-tu sûr ? » du kit, à la
// place de window.confirm (boîte grise du navigateur, hors charte).
//
// Utilisation, dans n'importe quel composant :
//   const confirmer = useConfirmation()
//   if (!(await confirmer({ titre: 'Supprimer la playlist ?', action: 'Supprimer', danger: true }))) return
//
// confirmer() ouvre la fenêtre et renvoie une PROMESSE : elle se
// résout à true (bouton d'action) ou false (Annuler, Échap, clic à
// côté). Le code qui l'attend reprend donc exactement là où il était,
// comme avec window.confirm.
//
// La fenêtre est un <dialog> natif ouvert avec showModal() : le
// navigateur gère pour nous le fond assombri, la touche Échap, le
// focus enfermé dans la fenêtre et son retour sur le bouton d'origine
// à la fermeture. Le focus part sur « Annuler » : une action
// destructive ne doit jamais partir d'un Entrée machinal.
// =============================================================
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

const ConfirmationContext = createContext(null)

export function ConfirmationProvider({ children }) {
  const { t } = useTranslation()
  const dialogue = useRef(null)
  // La demande en cours : { titre, texte, action, danger, resoudre }
  const [demande, setDemande] = useState(null)

  const confirmer = useCallback(
    (options) => new Promise((resoudre) => setDemande({ ...options, resoudre })),
    [],
  )

  // Ouvre la fenêtre dès qu'une demande arrive.
  useEffect(() => {
    if (demande && !dialogue.current.open) dialogue.current.showModal()
  }, [demande])

  function repondre(reponse) {
    demande?.resoudre(reponse)
    setDemande(null)
    if (dialogue.current.open) dialogue.current.close()
  }

  return (
    <ConfirmationContext.Provider value={confirmer}>
      {children}
      <dialog
        ref={dialogue}
        className="confirmation"
        aria-labelledby="confirmation-titre"
        aria-describedby={demande?.texte ? 'confirmation-texte' : undefined}
        // Échap : on répond « non » nous-mêmes (sinon la promesse resterait en attente)
        onCancel={(e) => {
          e.preventDefault()
          repondre(false)
        }}
        // Clic sur le fond assombri (en dehors de la boîte) = Annuler
        onClick={(e) => {
          if (e.target === dialogue.current) repondre(false)
        }}
      >
        {demande && (
          <div className="confirmation__boite">
            <h2 id="confirmation-titre" className="confirmation__titre">{demande.titre}</h2>
            {demande.texte && <p id="confirmation-texte" className="confirmation__texte">{demande.texte}</p>}
            <div className="confirmation__actions">
              {/* autoFocus : le focus démarre sur Annuler, le choix sans risque */}
              <button type="button" className="btn" onClick={() => repondre(false)} autoFocus>
                {t('commun.annuler')}
              </button>
              <button type="button" className={`btn ${demande.danger ? 'btn--danger' : 'btn--plein'}`} onClick={() => repondre(true)}>
                {demande.action}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </ConfirmationContext.Provider>
  )
}

// eslint-disable-next-line react/only-export-components
export function useConfirmation() {
  return useContext(ConfirmationContext)
}
