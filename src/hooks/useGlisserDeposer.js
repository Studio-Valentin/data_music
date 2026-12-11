// =============================================================
// useGlisserDeposer.js — Réordonner une liste en la faisant glisser,
// à la souris ET au doigt.
//
// Pourquoi pas le glisser-déposer natif du navigateur (draggable) ?
// Il ne marche pas au toucher sur la plupart des téléphones. On utilise
// donc les « Pointer Events », qui réunissent souris, doigt et stylet
// dans un seul jeu d'évènements (pointerdown, pointermove, pointerup).
//
// Fonctionnement :
//   - à la souris, on saisit la ligne n'importe où (sauf ses boutons et liens) ;
//   - au doigt, on saisit la POIGNÉE ⠿ (le reste de la ligne sert à faire
//     défiler la page normalement) ;
//   - la ligne suit le pointeur, les autres s'écartent pour lui faire place ;
//   - près du haut ou du bas de l'écran, la page défile toute seule ;
//   - au clavier : flèches haut / bas sur la poignée.
//
// Usage :
//   const { liste, demarrer, styleLigne, clavier, glisse } = useGlisserDeposer({ actif, deplacer })
//   <ol ref={liste}> <li onPointerDown={(e) => demarrer(e, i)} style={styleLigne(i)}> …
// =============================================================
import { useEffect, useRef, useState } from 'react'

const SEUIL = 6 // px parcourus avant que ce soit un glissement (en dessous, c'est un simple clic)
const MARGE_DEFILEMENT = 72 // px depuis le bord de l'écran où la page défile toute seule

export default function useGlisserDeposer({ actif, deplacer }) {
  // Ce qui est affiché pendant le glissement : quelle ligne, où elle irait, de combien elle a bougé.
  const [glisse, setGlisse] = useState(null) // { de, vers, decalage, hauteur }
  const liste = useRef(null) // l'élément <ol> / <ul> qui contient les lignes
  const session = useRef(null) // le glissement en cours (données qui n'ont pas besoin d'être affichées)

  // Si la page disparaît en plein glissement, on arrête proprement.
  useEffect(() => () => session.current?.arreter(), [])

  function demarrer(e, index) {
    if (!actif || session.current || !liste.current) return
    if (e.pointerType === 'mouse' && e.button !== 0) return // clic gauche uniquement
    const surPoignee = Boolean(e.target.closest('[data-poignee]'))
    if (e.pointerType !== 'mouse' && !surPoignee) return // au doigt : seulement depuis la poignée
    if (!surPoignee && e.target.closest('button, a, input, select, form')) return // les boutons gardent leur rôle

    // Position de chaque ligne dans la PAGE (et non dans l'écran) : ainsi les
    // calculs restent justes même quand la page défile pendant le glissement.
    const positions = [...liste.current.children].map((ligne) => {
      const r = ligne.getBoundingClientRect()
      return { haut: r.top + window.scrollY, hauteur: r.height }
    })
    const s = { de: index, vers: index, departY: e.clientY + window.scrollY, dernierY: e.clientY, lance: false, raf: 0 }

    // Calcule le décalage de la ligne et la place où elle tomberait.
    function calculer() {
      const decalage = s.dernierY + window.scrollY - s.departY
      if (!s.lance) {
        if (Math.abs(decalage) < SEUIL) return
        s.lance = true
        document.body.classList.add('glissement-en-cours')
      }
      const ligne = positions[s.de]
      const centre = ligne.haut + ligne.hauteur / 2 + decalage
      let vers = s.de
      positions.forEach((p, j) => {
        const milieu = p.haut + p.hauteur / 2
        if (j > s.de && centre > milieu) vers = j // on a dépassé le milieu d'une ligne plus bas
        if (j < s.de && centre < milieu && vers === s.de) vers = j // …ou d'une ligne plus haut
      })
      s.vers = vers
      setGlisse({ de: s.de, vers, decalage, hauteur: ligne.hauteur })
    }

    // Défilement automatique près des bords. Les bords « utiles » sont le bas
    // de l'en-tête (fixé en haut) et le haut du lecteur ou des onglets (en bas).
    function defiler() {
      if (s.lance) {
        const haut = Math.max(0, document.querySelector('.entete')?.getBoundingClientRect().bottom ?? 0)
        // Bas utile : le haut du lecteur ou de la barre d'onglets mobile, s'ils
        // sont affichés (une hauteur nulle = masqué par le CSS).
        const hautDe = (selecteur) => {
          const r = document.querySelector(selecteur)?.getBoundingClientRect()
          return r?.height ? r.top : Infinity
        }
        const bas = Math.min(window.innerHeight, hautDe('.lecteur'), hautDe('.barre-onglets'))
        let vitesse = 0
        if (s.dernierY < haut + MARGE_DEFILEMENT) vitesse = -Math.ceil((haut + MARGE_DEFILEMENT - s.dernierY) / 5)
        else if (s.dernierY > bas - MARGE_DEFILEMENT) vitesse = Math.ceil((s.dernierY - (bas - MARGE_DEFILEMENT)) / 5)
        vitesse = Math.max(-25, Math.min(25, vitesse)) // pas plus de 25 px par image
        if (vitesse) {
          window.scrollBy(0, vitesse)
          calculer()
        }
      }
      s.raf = requestAnimationFrame(defiler)
    }

    const bouger = (ev) => {
      if (ev.pointerId !== e.pointerId) return
      s.dernierY = ev.clientY
      calculer()
      if (s.lance) ev.preventDefault() // pas de sélection de texte pendant le glissement
    }
    const lacher = (ev) => {
      if (ev.pointerId !== e.pointerId) return
      const { lance, de, vers } = s
      s.arreter()
      if (lance && vers !== de) deplacer(de, vers)
    }
    const annuler = (ev) => ev.pointerId === e.pointerId && s.arreter()

    s.arreter = () => {
      cancelAnimationFrame(s.raf)
      window.removeEventListener('pointermove', bouger)
      window.removeEventListener('pointerup', lacher)
      window.removeEventListener('pointercancel', annuler)
      document.body.classList.remove('glissement-en-cours')
      session.current = null
      setGlisse(null)
    }

    window.addEventListener('pointermove', bouger, { passive: false })
    window.addEventListener('pointerup', lacher)
    window.addEventListener('pointercancel', annuler) // ex. le système reprend la main
    s.raf = requestAnimationFrame(defiler)
    session.current = s
  }

  // Style de chaque ligne pendant le glissement :
  //   - la ligne saisie suit le pointeur ;
  //   - celles qu'elle survole glissent d'une hauteur de ligne pour lui faire place.
  function styleLigne(i) {
    if (!glisse) return undefined
    const { de, vers, decalage, hauteur } = glisse
    if (i === de) return { transform: `translateY(${decalage}px)`, transition: 'none', position: 'relative', zIndex: 2 }
    if (de < vers && i > de && i <= vers) return { transform: `translateY(${-hauteur}px)` }
    if (vers < de && i >= vers && i < de) return { transform: `translateY(${hauteur}px)` }
    return { transform: 'translateY(0)' }
  }

  // Clavier : flèches haut / bas sur la poignée déplacent la ligne d'un cran.
  function clavier(e, index, total) {
    if (!actif) return
    const vers = e.key === 'ArrowUp' ? index - 1 : e.key === 'ArrowDown' ? index + 1 : null
    if (vers === null) return
    e.preventDefault() // sinon la page défile
    if (vers >= 0 && vers < total) deplacer(index, vers)
  }

  return { liste, demarrer, styleLigne, clavier, glisse }
}
