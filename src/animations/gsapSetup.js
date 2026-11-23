// =============================================================
// gsapSetup.js — Point central pour GSAP (la bibliothèque d'animation).
//
// Toutes les animations du site passent par GSAP (règle du projet).
// On enregistre ici, une seule fois, les extensions ("plugins") utilisées.
// Les autres fichiers importent ensuite gsap depuis CE fichier.
// =============================================================
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'

// useGSAP est un "hook" React fourni par GSAP : il lance les animations
// au bon moment et les nettoie automatiquement quand la page change.
gsap.registerPlugin(useGSAP)

// Réglages par défaut appliqués à toutes les animations
// (modifiables ponctuellement dans chaque animation).
gsap.defaults({
  duration: 0.6,      // durée en secondes
  ease: 'power2.out', // courbe d'accélération : démarre vite, ralentit à la fin
})

export { gsap, useGSAP }
