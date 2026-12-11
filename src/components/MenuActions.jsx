// =============================================================
// MenuActions.jsx — Petit menu déroulant « ⋯ » (plus d'actions).
//
// Les actions secondaires d'une page y sont rangées pour ne laisser
// visibles que les actions principales.
//
// Accessibilité : modèle « menu bouton » du W3C (ARIA Authoring Practices).
//  - le bouton annonce un menu (aria-haspopup) et son état (aria-expanded) ;
//  - à l'ouverture, le focus va sur la première action ;
//  - ↑ ↓ passent d'une action à l'autre (en boucle), Début / Fin aux bouts ;
//  - Échap ferme et rend le focus au bouton ; Tab ou un clic dehors ferme.
//
// Props :
//   libelle : nom du bouton pour les lecteurs d'écran (« Plus d'actions »)
//   actions : [{ cle, libelle, icone?, onChoisir, danger?, coche?, separe? }]
//     - coche (true/false) : action « interrupteur » (ex. lecture aléatoire),
//       annoncée comme case cochée ou non ;
//     - separe : un trait la sépare des actions du dessus (ex. Supprimer).
// =============================================================
import { useEffect, useId, useRef, useState } from 'react'
import Icone from './Icone'

export default function MenuActions({ libelle, actions }) {
  const [ouvert, setOuvert] = useState(false)
  const [versLaDroite, setVersLaDroite] = useState(false) // bouton trop près du bord gauche
  const idMenu = useId()
  const racine = useRef(null)
  const bouton = useRef(null)
  const menu = useRef(null)

  // Les éléments du menu, dans l'ordre (pour les flèches du clavier)
  const elements = () => [...(menu.current?.querySelectorAll('[role^="menuitem"]') ?? [])]

  function fermer(rendreFocus = true) {
    setOuvert(false)
    if (rendreFocus) bouton.current?.focus()
  }

  // À l'ouverture : focus sur la première action.
  useEffect(() => {
    if (ouvert) menu.current?.querySelector('[role^="menuitem"]')?.focus()
  }, [ouvert])

  // Clic (ou toucher) en dehors du menu : on le ferme, sans voler le focus.
  useEffect(() => {
    if (!ouvert) return
    const dehors = (e) => {
      if (!racine.current?.contains(e.target)) setOuvert(false)
    }
    document.addEventListener('pointerdown', dehors)
    return () => document.removeEventListener('pointerdown', dehors)
  }, [ouvert])

  function clavierMenu(e) {
    const liste = elements()
    const i = liste.indexOf(document.activeElement)
    const aller = (n) => {
      e.preventDefault()
      liste[(n + liste.length) % liste.length]?.focus()
    }
    if (e.key === 'ArrowDown') aller(i + 1)
    else if (e.key === 'ArrowUp') aller(i - 1)
    else if (e.key === 'Home') aller(0)
    else if (e.key === 'End') aller(liste.length - 1)
    else if (e.key === 'Escape') {
      e.preventDefault()
      fermer()
    } else if (e.key === 'Tab') fermer(false)
  }

  // Bouton du menu : ↓ (ou ↑) l'ouvre aussi, comme Entrée et Espace.
  function clavierBouton(e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      ouvrir()
    }
  }

  // Le menu s'aligne sur le bord droit du bouton ; s'il n'a pas la place
  // à gauche (bouton près du bord de l'écran), il s'ouvre vers la droite.
  function ouvrir() {
    setVersLaDroite(bouton.current.getBoundingClientRect().right < 260)
    setOuvert(true)
  }

  function choisir(action) {
    // On ferme d'abord et on rend le focus au bouton : si l'action ouvre un
    // champ (autoFocus) ou une fenêtre, c'est elle qui prendra le focus.
    fermer()
    action.onChoisir()
  }

  return (
    <div ref={racine} className="menu-actions">
      <button
        ref={bouton}
        type="button"
        className="btn btn--icone"
        aria-haspopup="menu"
        aria-expanded={ouvert}
        aria-controls={ouvert ? idMenu : undefined}
        aria-label={libelle}
        title={libelle}
        onClick={() => (ouvert ? setOuvert(false) : ouvrir())}
        onKeyDown={clavierBouton}
      >
        <Icone nom="options" />
      </button>

      {ouvert && (
        <ul ref={menu} id={idMenu} role="menu" aria-label={libelle} className={`menu-actions__liste ${versLaDroite ? 'menu-actions__liste--gauche' : ''}`} onKeyDown={clavierMenu}>
          {actions.map((a) => (
            <li key={a.cle} role="none" className={a.separe ? 'menu-actions__separe' : undefined}>
              <button
                type="button"
                role={a.coche === undefined ? 'menuitem' : 'menuitemcheckbox'}
                aria-checked={a.coche === undefined ? undefined : a.coche}
                tabIndex={-1}
                className={`menu-actions__action ${a.danger ? 'menu-actions__action--danger' : ''}`}
                onClick={() => choisir(a)}
              >
                {a.icone && <Icone nom={a.icone} taille={18} />}
                <span className="menu-actions__libelle">{a.libelle}</span>
                {a.coche && <Icone nom="valider" taille={18} className="menu-actions__coche" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
