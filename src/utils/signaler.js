// =============================================================
// signaler.js — Afficher un message d'erreur en bas de l'écran, depuis
// n'importe où (le composant MessageGlobal l'affiche).
// "cle" est une clé de traduction.
// =============================================================
export function signalerErreur(cle) {
  window.dispatchEvent(new CustomEvent('moodio:message', { detail: cle }))
}
