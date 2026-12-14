// =============================================================
// navigation.js — Petits outils partagés par l'en-tête et la barre
// d'onglets mobile.
// =============================================================

// Nom de l'événement qui demande l'ouverture du champ de recherche.
// La barre d'onglets l'envoie, l'en-tête (qui contient le champ) l'écoute :
// les deux composants n'ont pas à se connaître.
export const OUVRIR_RECHERCHE = 'moodio:ouvrir-recherche'

// Même principe pour la fenêtre d'avis : le bouton flottant et le lien du pied
// de page demandent son ouverture, <Retour> l'écoute.
export const OUVRIR_AVIS = 'moodio:ouvrir-avis'

// Le lien est-il « actif » pour l'adresse affichée ?
// `prefixes` : débuts d'adresse qui l'allument. '/' n'allume que l'accueil
// (sinon toutes les adresses, qui commencent par '/', l'allumeraient).
export function estActif(pathname, prefixes) {
  return prefixes.some((p) => (p === '/' ? pathname === '/' : pathname.startsWith(p)))
}
