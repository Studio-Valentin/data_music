// =============================================================
// api/client.js — Parler à notre serveur (/api).
//
// - Le cookie de session est envoyé tout seul par le navigateur.
// - "csrf" est un jeton donné par le serveur : il prouve que la demande vient
//   bien de notre site. Il reste en mémoire, jamais dans le localStorage.
// - Les erreurs sont des clés de traduction (ex. 'erreurs.injoignable').
// =============================================================
const DELAI = 15000 // au-delà de 15 secondes, on abandonne

let csrf = null
let idConnu = null // le membre que l'interface croit connecté

export const estConnecte = () => idConnu !== null

// Prévient le reste du site : la session a changé (expirée, ou autre onglet).
function annoncer(utilisateur) {
  window.dispatchEvent(new CustomEvent('moodio:session', { detail: utilisateur }))
}

// À appeler quand le serveur nous dit qui est connecté.
export function memoriserSession(reponse) {
  csrf = reponse?.csrf ?? null
  idConnu = reponse?.utilisateur?.id ?? null
  return reponse?.utilisateur ?? null
}

class ErreurServeur extends Error {
  constructor(code, statut) {
    super(code)
    this.statut = statut
  }
}

async function envoyer(methode, chemin, corps) {
  const image = corps instanceof Blob
  const entetes = {}
  if (image) entetes['content-type'] = corps.type
  else if (corps !== undefined) entetes['content-type'] = 'application/json'
  if (csrf && methode !== 'GET') entetes['x-csrf-token'] = csrf

  let reponse
  let donnees = null
  try {
    reponse = await fetch('/api' + chemin, {
      method: methode,
      headers: entetes,
      body: corps === undefined || image ? corps : JSON.stringify(corps),
      credentials: 'same-origin',
      signal: AbortSignal.timeout(DELAI),
    })
    if (reponse.status === 204) return null
    if ((reponse.headers.get('content-type') ?? '').includes('application/json')) donnees = await reponse.json()
  } catch {
    throw new ErreurServeur('erreurs.injoignable', 0)
  }
  // Pas de JSON : ce n'est pas notre API qui répond (elle est arrêtée, ou redémarre).
  if (donnees === null) throw new ErreurServeur('erreurs.injoignable', reponse.status)
  if (!reponse.ok) throw new ErreurServeur(donnees.erreur ?? 'erreurs.serveur', reponse.status)
  return donnees
}

export async function appel(methode, chemin, corps) {
  try {
    return await envoyer(methode, chemin, corps)
  } catch (erreur) {
    if (erreur.message === 'erreurs.session' && idConnu) {
      memoriserSession(null)
      annoncer(null)
    }
    if (erreur.message !== 'erreurs.csrf') throw erreur
    // Le jeton a changé : connexion ou déconnexion dans un autre onglet ?
    const attendu = idConnu
    const utilisateur = memoriserSession(await envoyer('GET', '/session'))
    if (idConnu !== attendu) {
      // Ce n'est plus la même personne : on n'agit surtout pas à sa place.
      annoncer(utilisateur)
      throw new ErreurServeur('erreurs.session', 401)
    }
    return envoyer(methode, chemin, corps)
  }
}
