// =============================================================
// theme.js — Thème clair / sombre / auto.
//
// Trois CHOIX possibles pour la personne : 'clair', 'sombre' ou
// 'systeme' (« Auto » à l'écran : suit le réglage de l'appareil).
// Un seul THÈME appliqué à la page : 'clair' ou 'sombre', posé sur
// <html data-theme="…"> (les couleurs sont dans styles/tokens.css).
//
// Le choix est mémorisé dans le navigateur (localStorage). C'est un
// réglage d'affichage, pas une donnée personnelle : il n'est jamais
// envoyé au serveur.
//
// Deux commandes partagent ce réglage : le bouton soleil / lune de
// l'en-tête (bascule rapide clair ↔ sombre) et le choix Clair / Sombre /
// Auto du pied de page. Le hook useTheme() les tient d'accord : quand
// l'un change le thème, l'autre se met à jour.
//
// ⚠️ index.html contient une copie de lireChoix + resoudre : elle
// s'exécute AVANT l'affichage, pour éviter un éclair blanc en sombre.
// Si tu changes la clé ou les couleurs ici, change-les aussi là-bas.
// =============================================================

import { useSyncExternalStore } from 'react'

export const CLE_THEME = 'moodio-theme'
export const CHOIX_THEME = ['clair', 'sombre', 'systeme']

// Couleur de la barre du navigateur (et de la barre d'état de l'app
// installée) : le fond de page de chaque thème (--fond).
const COULEUR_BARRE = { clair: '#fafaf9', sombre: '#0e0e0e' }

const appareilEnSombre = () => window.matchMedia('(prefers-color-scheme: dark)')

export function lireChoixTheme() {
  try {
    const choix = localStorage.getItem(CLE_THEME)
    return CHOIX_THEME.includes(choix) ? choix : 'systeme'
  } catch {
    // Navigation privée stricte : pas de stockage, on suit l'appareil.
    return 'systeme'
  }
}

// Choix → thème réellement appliqué.
function resoudre(choix) {
  if (choix === 'systeme') return appareilEnSombre().matches ? 'sombre' : 'clair'
  return choix
}

// Les composants abonnés (useTheme) : prévenus à chaque changement.
const abonnes = new Set()

function appliquer(choix) {
  const theme = resoudre(choix)
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COULEUR_BARRE[theme])
  abonnes.forEach((prevenir) => prevenir())
}

// Enregistre et applique le choix de la personne.
export function choisirTheme(choix) {
  try {
    // « Auto » est la valeur par défaut : inutile de la garder.
    if (choix === 'systeme') localStorage.removeItem(CLE_THEME)
    else localStorage.setItem(CLE_THEME, choix)
  } catch {
    // Pas de stockage : le choix vaut jusqu'à la fermeture de la page.
  }
  appliquer(choix)
}

// Bascule rapide (bouton de l'en-tête) : passe au thème opposé à celui
// affiché, et le retient (on quitte « Auto »).
export function basculerTheme() {
  choisirTheme(document.documentElement.dataset.theme === 'sombre' ? 'clair' : 'sombre')
}

// Hook React : { choix, theme } toujours à jour.
// useSyncExternalStore relit l'état à chaque prévenir() : le thème vit
// hors de React (attribut de <html>, localStorage), React s'y abonne.
function sAbonner(prevenir) {
  abonnes.add(prevenir)
  return () => abonnes.delete(prevenir)
}
// Une chaîne (et non un objet) : React compare les valeurs avec ===.
const lireEtat = () => `${lireChoixTheme()}:${document.documentElement.dataset.theme ?? 'clair'}`

export function useTheme() {
  const [choix, theme] = useSyncExternalStore(sAbonner, lireEtat).split(':')
  return { choix, theme }
}

// À appeler une fois au démarrage : en « Auto », la page suit
// l'appareil quand il bascule (par exemple le soir, en mode auto).
export function suivreAppareil() {
  appliquer(lireChoixTheme())
  appareilEnSombre().addEventListener('change', () => {
    if (lireChoixTheme() === 'systeme') appliquer('systeme')
  })
}
