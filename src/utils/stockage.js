// =============================================================
// stockage.js — Petite "boîte à outils" pour le localStorage.
//
// Le localStorage est une mémoire du navigateur qui garde des textes
// même après fermeture de l'onglet. On s'en sert pour des réglages
// (thème, volume du lecteur…).
// Il peut être bloqué (navigation privée) : on protège donc chaque
// accès avec try / catch pour que le site ne plante jamais.
// =============================================================

const PREFIXE = 'datamusic:'

export function lire(cle, valeurParDefaut) {
  try {
    const texte = localStorage.getItem(PREFIXE + cle)
    return texte ? JSON.parse(texte) : valeurParDefaut
  } catch {
    return valeurParDefaut
  }
}

// Renvoie true si l'écriture a réussi, false sinon
// (stockage bloqué, ou plein : le localStorage est limité à ~5 Mo).
export function ecrire(cle, valeur) {
  try {
    localStorage.setItem(PREFIXE + cle, JSON.stringify(valeur))
    return true
  } catch {
    // Stockage indisponible : les données ne seront gardées que le temps de la visite.
    return false
  }
}

export function supprimer(cle) {
  try {
    localStorage.removeItem(PREFIXE + cle)
  } catch {
    // ignoré
  }
}

// Simule le temps de réponse d'un serveur (pour voir les états "chargement").
export function attendre(ms = 250) {
  return new Promise((resoudre) => setTimeout(resoudre, ms))
}
