// =============================================================
// signaler.js — Afficher un message bref en haut de l'écran, depuis
// n'importe où (le composant MessageGlobal l'affiche).
// "cle" est une clé de traduction.
//   signalerErreur : une action n'a pas pu se faire (bordure rouge, lu tout de suite)
//   signalerSucces : une action discrète a réussi, ex. « Lien copié »
// =============================================================
export function signalerErreur(cle) {
  window.dispatchEvent(new CustomEvent('moodio:message', { detail: cle }))
}

export function signalerSucces(cle) {
  window.dispatchEvent(new CustomEvent('moodio:message', { detail: { cle, type: 'succes' } }))
}
