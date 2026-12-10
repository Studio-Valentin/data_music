// =============================================================
// youtube/client.js — Parler à l'API YouTube Data v3.
//
// La clé reste sur le serveur : le navigateur ne la voit jamais. Elle est
// envoyée dans un en-tête (et non dans l'adresse), pour qu'elle n'apparaisse
// dans aucun journal.
// =============================================================
import { ErreurApi } from '../erreurs.js'

const DELAI = 10_000

const indisponible = () => new ErreurApi(503, 'youtube.erreurs.indisponible')

export function creerClientYouTube(reglages, { envoyer = fetch, signaler = () => {} } = {}) {
  // GET sur l'API YouTube ; null si la ressource n'existe pas (404).
  async function obtenir(chemin, parametres) {
    if (!reglages.actif) throw indisponible()
    const url = new URL(reglages.adresse + chemin)
    for (const [cle, valeur] of Object.entries(parametres)) if (valeur) url.searchParams.set(cle, valeur)
    let reponse
    try {
      reponse = await envoyer(url, { headers: { 'x-goog-api-key': reglages.cle, accept: 'application/json' }, signal: AbortSignal.timeout(DELAI) })
    } catch {
      signaler('injoignable')
      throw indisponible()
    }
    if (reponse.status === 404) return null
    let corps = null
    try {
      corps = await reponse.json()
    } catch {
      throw indisponible()
    }
    if (reponse.ok) return corps
    // La RAISON du refus (ex. API_KEY_IP_ADDRESS_BLOCKED, quotaExceeded) est
    // notée dans le journal : elle dit quoi corriger, sans rien révéler.
    const raisons = [...(corps?.error?.errors ?? []).map((e) => e.reason), ...(corps?.error?.details ?? []).map((d) => d.reason)].filter(Boolean)
    signaler(`${reponse.status} ${raisons.join(' ')}`.trim())
    if (reponse.status === 429 || raisons.some((r) => /quota|rateLimit|RATE_LIMIT/i.test(r))) throw new ErreurApi(503, 'youtube.erreurs.quota')
    throw indisponible()
  }

  return { actif: reglages.actif, obtenir }
}
