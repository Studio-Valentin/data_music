// =============================================================
// discogs/catalogue.js — Le catalogue Discogs, avec sa mémoire.
//
// Chaque fiche lue chez Discogs est gardée dans la table catalogue_cache.
// On la redemande quand elle devient trop ancienne. Si Discogs ne répond
// pas à ce moment-là, on sert la copie ancienne plutôt qu'une erreur.
//
// Durées de conservation :
//   - disques, artistes, labels et discographies : 7 jours (ces fiches
//     changent rarement) ;
//   - recherches et suggestions : 1 jour ;
//   - résumés (pour afficher les collections) : pas de limite, ils sont
//     remis à jour chaque fois que la fiche complète est relue.
// =============================================================
import { createHash } from 'node:crypto'
import { versDisque, versEntite, versResume, versResumeDiscographie, versResumeRecherche, versSuggestion } from './convertir.js'

const JOUR = 24 * 3600 * 1000
export const DUREES = { fiche: 7 * JOUR, recherche: JOUR }
const MANQUANTS_PAR_DEMANDE = 5 // résumés absents redemandés à Discogs à chaque affichage d'une liste
const DISCOGRAPHIE_MAX = 200

// Une recherche peut être longue : on la remplace par son empreinte dans la clé.
const empreinte = (texte) => createHash('sha256').update(texte).digest('hex').slice(0, 40)

export function creerCatalogue({ base, client, maintenant = () => new Date() }) {
  async function lireCache(cle) {
    const ligne = await base('catalogue_cache').where({ cle }).first()
    return ligne ? { donnees: JSON.parse(ligne.donnees), maj: ligne.maj_le } : null
  }
  async function ecrireCache(t, cle, donnees) {
    await t('catalogue_cache')
      .insert({ cle, donnees: JSON.stringify(donnees), maj_le: maintenant() })
      .onConflict('cle')
      .merge()
  }

  // Lit la copie si elle est récente ; sinon demande à Discogs (via "charger").
  // "null" (introuvable chez Discogs) n'est pas gardé : on redemandera.
  async function avecCache(cle, duree, charger) {
    const copie = await lireCache(cle)
    if (copie && maintenant() - copie.maj < duree) return copie.donnees
    try {
      const frais = await charger()
      if (frais !== null) await ecrireCache(base, cle, frais)
      return frais
    } catch (e) {
      if (copie) return copie.donnees // Discogs indisponible : la copie ancienne vaut mieux que rien
      throw e
    }
  }

  // options : { fond: true } pour un travail en arrière-plan (voir client.js)
  async function disque(id, options) {
    return avecCache(`disque:${id}`, DUREES.fiche, async () => {
      const r = await client.obtenir(`/releases/${id}`, {}, options)
      if (!r) return null
      const complet = versDisque(r)
      const { tracklist: _t, videos: _v, ...resume } = complet
      await ecrireCache(base, `resume:${id}`, resume)
      return complet
    })
  }

  // Les résumés de plusieurs disques (une collection, une playlist…).
  // On ne fait attendre personne : au plus quelques fiches absentes sont
  // demandées à Discogs ; les autres arriveront aux affichages suivants.
  async function resumes(ids) {
    const lignes = await base('catalogue_cache').whereIn('cle', ids.map((id) => `resume:${id}`))
    const connus = new Map(lignes.map((l) => [l.cle.slice('resume:'.length), JSON.parse(l.donnees)]))
    const manquants = ids.filter((id) => !connus.has(id)).slice(0, MANQUANTS_PAR_DEMANDE)
    for (const id of manquants) {
      try {
        const complet = await disque(id)
        if (complet) {
          const { tracklist: _t, videos: _v, ...resume } = complet
          connus.set(id, resume)
        }
      } catch {
        break // Discogs occupé : on s'arrête là pour cette fois
      }
    }
    return ids.map((id) => connus.get(id)).filter(Boolean)
  }

  // Recherche de disques : vinyles seulement (Moodio parle de vinyles).
  function recherche(q) {
    return avecCache(`recherche:${empreinte(q)}`, DUREES.recherche, async () => {
      const r = await client.obtenir('/database/search', { q, type: 'release', format: 'Vinyl', per_page: 50 })
      return (r?.results ?? []).map(versResumeRecherche)
    })
  }

  function suggestions(q) {
    // « v2 » : depuis qu'elles portent une image (les anciennes, sans image, sont ignorées)
    return avecCache(`suggestions:v2:${empreinte(q)}`, DUREES.recherche, async () => {
      const r = await client.obtenir('/database/search', { q, per_page: 20 })
      return (r?.results ?? []).map(versSuggestion).filter(Boolean).slice(0, 8)
    })
  }

  function entite(type, id) {
    const chemin = type === 'artiste' ? 'artists' : 'labels'
    return avecCache(`${type}:${id}`, DUREES.fiche, async () => {
      const r = await client.obtenir(`/${chemin}/${id}`)
      return r ? versEntite(r, type) : null
    })
  }

  // Discographie : les disques où l'artiste est l'artiste principal, ou ceux du label.
  function discographie(type, id) {
    const chemin = type === 'artiste' ? 'artists' : 'labels'
    return avecCache(`disco-${type}:${id}`, DUREES.fiche, async () => {
      const fiche = await entite(type, id)
      if (!fiche) return null
      const r = await client.obtenir(`/${chemin}/${id}/releases`, { sort: 'year', sort_order: 'desc', per_page: 100 })
      const vus = new Set()
      const disques = []
      for (const ligne of r?.releases ?? []) {
        if (type === 'artiste' && ligne.role && ligne.role !== 'Main') continue
        const resume = versResumeDiscographie(ligne, type === 'label' ? { label: { id: fiche.id, name: fiche.name } } : {})
        if (!resume || vus.has(resume.id)) continue
        if (type === 'artiste') resume.artists = [{ id: fiche.id, name: fiche.name }]
        vus.add(resume.id)
        disques.push(resume)
      }
      return disques.slice(0, DISCOGRAPHIE_MAX)
    })
  }

  // Les résumés lus pendant un import (collection ou wantlist d'un membre)
  async function memoriserResumes(liste) {
    if (!liste.length) return
    await base.transaction(async (t) => {
      for (const r of liste) await ecrireCache(t, `resume:${r.id}`, r)
    })
  }

  // Ménage : les recherches de plus de 2 jours n'ont plus d'intérêt.
  function menage() {
    const limite = new Date(maintenant() - 2 * DUREES.recherche)
    return base('catalogue_cache')
      .where('maj_le', '<', limite)
      .andWhere((q) => q.where('cle', 'like', 'recherche:%').orWhere('cle', 'like', 'suggestions:%'))
      .del()
      // Analyses de playlists : vinyles retrouvés (7 jours), BPM (30 jours)
      .then(() => base('catalogue_cache').where('cle', 'like', 'vinyle:%').andWhere('maj_le', '<', new Date(maintenant() - 8 * JOUR)).del())
      .then(() => base('catalogue_cache').where('cle', 'like', 'bpm:%').andWhere('maj_le', '<', new Date(maintenant() - 31 * JOUR)).del())
  }

  return { actif: client.actif, client, avecCache, disque, resumes, recherche, suggestions, entite, discographie, memoriserResumes, menage, versResume }
}
