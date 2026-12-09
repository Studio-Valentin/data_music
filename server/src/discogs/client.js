// =============================================================
// discogs/client.js — Parler à l'API Discogs (https://api.discogs.com).
//
// - On s'identifie avec la clé et le secret de l'APPLICATION Moodio
//   (en-tête "Authorization: Discogs key=…, secret=…"), ou un jeton personnel
//   ("Discogs token=…"). Ils restent sur le serveur : le navigateur ne parle
//   jamais directement à Discogs.
// - Discogs accepte environ 60 demandes par minute. Au-delà, il répond 429
//   ("trop de demandes"). On tient donc nous-mêmes le compte sur une minute
//   glissante, et on fait patienter les demandes en trop.
// - Discogs indique aussi, dans chaque réponse, combien il nous en reste
//   (en-tête X-Discogs-Ratelimit-Remaining) : s'il n'en reste presque plus,
//   on ralentit, même si notre propre compte dit le contraire.
// =============================================================
import { ErreurApi } from '../erreurs.js'

const DELAI = 10_000 // une réponse de Discogs qui tarde plus de 10 s est abandonnée
const MINUTE = 60_000
// Un visiteur n'attend pas plus de 20 s : au-delà, on répond « réessayez ».
// Un import, lui, tourne en arrière-plan : il peut patienter.
const ATTENTE_MAX = 20_000

const indisponible = () => new ErreurApi(503, 'catalogue.erreurs.indisponible')
const occupe = () => new ErreurApi(503, 'catalogue.erreurs.occupe')

export function creerClientDiscogs(reglages, { maintenant = Date.now, patienter = (ms) => new Promise((r) => setTimeout(r, ms)), envoyer = fetch } = {}) {
  const envois = [] // dates des demandes de la dernière minute
  let pauseJusqua = 0 // Discogs nous a demandé de ralentir

  // Combien de temps attendre avant de pouvoir envoyer une demande ?
  function attenteNecessaire() {
    const t = maintenant()
    while (envois.length && envois[0] <= t - MINUTE) envois.shift()
    const parCompte = envois.length >= reglages.parMinute ? envois[0] + MINUTE - t : 0
    return Math.max(parCompte, pauseJusqua - t, 0)
  }

  // Les demandes passent une par une : le compte reste juste, même si
  // plusieurs visiteurs cherchent en même temps.
  let file = Promise.resolve()
  function aTonTour(action) {
    const suite = file.then(action, action)
    file = suite.catch(() => {})
    return suite
  }

  async function obtenir(chemin, parametres, attenteMax, essai = 1) {
    const attente = attenteNecessaire()
    if (attente > attenteMax) throw occupe()
    if (attente > 0) await patienter(attente)
    envois.push(maintenant())

    const url = new URL(reglages.adresse + chemin)
    for (const [cle, valeur] of Object.entries(parametres)) if (valeur !== undefined && valeur !== '') url.searchParams.set(cle, valeur)
    let reponse
    try {
      reponse = await envoyer(url, {
        headers: {
          'user-agent': reglages.agent,
          authorization: reglages.cle ? `Discogs key=${reglages.cle}, secret=${reglages.secret}` : `Discogs token=${reglages.jeton}`,
          accept: 'application/vnd.discogs.v2.discogs+json',
        },
        signal: AbortSignal.timeout(DELAI),
      })
    } catch {
      throw indisponible() // Discogs injoignable ou trop lent
    }

    // Il ne reste presque plus de demandes : on étale les suivantes.
    // (en-tête absent : on se fie à notre propre compte)
    const entete = reponse.headers.get('x-discogs-ratelimit-remaining')
    const restantes = entete === null ? NaN : Number(entete)
    if (Number.isFinite(restantes) && restantes <= 2) pauseJusqua = maintenant() + MINUTE / reglages.parMinute * 3

    if (reponse.status === 429) {
      pauseJusqua = maintenant() + 5000
      if (essai === 1) return obtenir(chemin, parametres, attenteMax, 2) // un seul nouvel essai
      throw occupe()
    }
    if (reponse.status === 404) return null
    if (reponse.status === 403) throw new ErreurApi(403, 'discogs.erreurs.prive')
    if (!reponse.ok) throw indisponible()
    try {
      return await reponse.json()
    } catch {
      throw indisponible()
    }
  }

  return {
    actif: reglages.actif,
    // GET sur Discogs ; null si la ressource n'existe pas (404).
    // attenteMax : Infinity pour un travail en arrière-plan (import).
    obtenir: (chemin, parametres = {}, { attenteMax = ATTENTE_MAX } = {}) => {
      if (!reglages.actif) return Promise.reject(indisponible())
      return aTonTour(() => obtenir(chemin, parametres, attenteMax))
    },
  }
}
