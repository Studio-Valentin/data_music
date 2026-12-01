// =============================================================
// retour.js — Adresse où revenir après la connexion (?retour=…).
//
// ⚠️ Ce paramètre peut être écrit par n'importe qui dans un lien. On n'accepte
// qu'une page de NOTRE site : "//pirate.com" mènerait ailleurs.
// =============================================================
export function adresseDeRetour(params, parDefaut = '/collection') {
  const retour = params.get('retour') ?? ''
  try {
    const adresse = new URL(retour, window.location.origin)
    const interne = retour.startsWith('/') && adresse.origin === window.location.origin && !adresse.pathname.startsWith('//')
    return interne ? adresse.pathname + adresse.search + adresse.hash : parDefaut
  } catch {
    return parDefaut
  }
}
