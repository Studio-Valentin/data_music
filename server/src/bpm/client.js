// =============================================================
// bpm/client.js — Le BPM et la tonalité d'un morceau, par GetSongBPM.
//
// https://getsongbpm.com : base de données gratuite, avec une clé. En
// échange, le site doit afficher un lien vers GetSongBPM (voir PiedDePage).
// La clé reste sur le serveur, envoyée dans un en-tête (jamais dans l'adresse).
//
// Les réponses sont gardées 30 jours dans catalogue_cache, et partagées
// entre les membres : un morceau n'est demandé qu'une fois.
// =============================================================
import { createHash } from 'node:crypto'
import { ErreurApi } from '../erreurs.js'
import { memeArtiste, memeTitre, normaliser } from '../texte.js'
import { versCamelot } from './tonalite.js'

const DELAI = 10_000
const HEURE = 3600 * 1000
export const DUREE = 30 * 24 * HEURE

export const limiteBpm = () => new ErreurApi(503, 'analyse.erreurs.bpmLimite')
const indisponible = () => new ErreurApi(503, 'analyse.erreurs.bpmIndisponible')

export function creerClientBpm(reglages, { envoyer = fetch, signaler = () => {}, maintenant = Date.now } = {}) {
  const envois = [] // dates des demandes de la dernière heure

  async function obtenir(chemin, parametres) {
    if (!reglages.actif) throw indisponible()
    const t = maintenant()
    while (envois.length && envois[0] <= t - HEURE) envois.shift()
    if (envois.length >= reglages.parHeure) throw limiteBpm()
    envois.push(t)
    const url = new URL(reglages.adresse + chemin)
    for (const [cle, valeur] of Object.entries(parametres)) url.searchParams.set(cle, valeur)
    let reponse
    try {
      reponse = await envoyer(url, { headers: { 'x-api-key': reglages.cle, accept: 'application/json' }, signal: AbortSignal.timeout(DELAI) })
    } catch {
      signaler('injoignable')
      throw indisponible()
    }
    if (reponse.status === 404) return null
    if (reponse.status === 429) {
      signaler('429')
      throw limiteBpm()
    }
    if (!reponse.ok) {
      signaler(String(reponse.status)) // ex. 401 : clé refusée
      throw indisponible()
    }
    try {
      return await reponse.json()
    } catch {
      throw indisponible()
    }
  }

  // Le BPM et la tonalité d'un morceau : { bpm, tonalite } (chacun peut être
  // null), ou null si GetSongBPM ne connaît pas ce morceau.
  async function chercher(artiste, titre) {
    const r = await obtenir('/search/', { type: 'both', lookup: `song:${titre} artist:${artiste}`, limit: '5' })
    // Sans résultat, GetSongBPM répond { search: { error: 'no result' } }
    for (const s of Array.isArray(r?.search) ? r.search : []) {
      if (!memeTitre(titre, s?.title) || !memeArtiste(artiste, s?.artist?.name)) continue
      let fiche = s
      // Le résultat de recherche ne donne pas toujours le tempo : on lit la fiche.
      if (fiche.tempo == null && fiche.key_of == null && fiche.open_key == null && s.id) fiche = (await obtenir('/song/', { id: String(s.id) }))?.song ?? s
      const tempo = Number.parseFloat(fiche.tempo)
      const bpm = tempo >= 20 && tempo <= 999 ? Math.round(tempo * 100) / 100 : null
      const tonalite = versCamelot(fiche.open_key) ?? versCamelot(fiche.key_of)
      return bpm || tonalite ? { bpm, tonalite } : null
    }
    return null
  }

  return { actif: reglages.actif, chercher }
}

// Avec la mémoire partagée (catalogue_cache). « Inconnu » est gardé aussi.
export function creerBpm({ client, avecCache }) {
  return {
    actif: client.actif,
    async pour(artiste, titre) {
      const cle = `bpm:${createHash('sha256').update(`${normaliser(artiste)}|${normaliser(titre)}`).digest('hex').slice(0, 40)}`
      const r = await avecCache(cle, DUREE, async () => ({ resultat: await client.chercher(artiste, titre) }))
      return r?.resultat ?? null
    },
  }
}
