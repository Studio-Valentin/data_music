// =============================================================
// playlists.js — Playlists : lire, créer, modifier, réordonner.
//
// Une playlist qu'on n'a pas le droit de voir répond "introuvable" (404),
// exactement comme si elle n'existait pas : on ne révèle rien.
// =============================================================
import { randomUUID } from 'node:crypto'
import * as v from '../validation.js'
import { introuvable, requeteInvalide } from '../erreurs.js'
import { peutModifierPlaylist, peutVoirPlaylist, peutVoirProfil } from '../regles/visibilite.js'
import { statutAbonnement } from './social.js'

const MAX_PLAYLISTS = 500
const MAX_MORCEAUX = 2000
const absente = () => introuvable('playlists.erreurs.introuvable')

// Le format attendu par le site (voir src/utils/morceaux.js)
const versMorceau = (m) => ({
  id: m.morceau_id,
  titre: m.titre,
  artiste: m.artiste,
  disqueId: m.disque_id,
  disqueTitre: m.disque_titre,
  position: m.position_disque,
  annee: m.annee,
  videoId: m.video_id,
  bpm: m.bpm === null ? null : Number(m.bpm), // MySQL renvoie les décimaux en texte
  tonalite: m.tonalite,
  sourceBpm: m.source_bpm,
  genre: m.genre,
  label: m.label,
  ajouteLe: m.ajoute_le,
})

export async function lirePlaylists(base, condition) {
  const playlists = await base('playlists').where(condition).orderBy([{ column: 'modifiee_le', order: 'desc' }, 'id'])
  if (!playlists.length) return []
  const lignes = await base('playlist_morceaux')
    .whereIn('playlist_id', playlists.map((p) => p.id))
    .orderBy(['playlist_id', 'rang'])
  const parPlaylist = new Map(playlists.map((p) => [p.id, []]))
  for (const l of lignes) parPlaylist.get(l.playlist_id)?.push(versMorceau(l))
  return playlists.map((p) => ({
    id: p.id,
    proprietaireId: p.proprietaire_id,
    nom: p.nom,
    estPublique: Boolean(p.est_publique),
    smart: Boolean(p.smart), // ordre « smart » demandé par l'auteur (calculé à l'affichage)
    origine: p.origine,
    creeLe: p.creee_le,
    modifieLe: p.modifiee_le,
    morceaux: parPlaylist.get(p.id),
  }))
}

export default async function playlists(app, { config, base, securite }) {
  const membre = { preHandler: securite.exigerMembre }
  const lire = async (id) => (await lirePlaylists(base, { id }))[0]

  // Modifie UNE playlist. La ligne est verrouillée pendant l'opération :
  // deux modifications simultanées passent l'une après l'autre.
  async function modifier(requete, action) {
    const id = v.uuid(requete.params.id)
    await base.transaction(async (t) => {
      const p = id && (await t('playlists').where({ id }).forUpdate().first())
      if (!p || !peutModifierPlaylist(p, requete.utilisateur.id)) throw absente()
      await action(t, id)
      await t('playlists').where({ id }).update({ modifiee_le: new Date() })
    })
    return id
  }

  // Ajoute à la fin, sans doublon. Renvoie le nombre de morceaux ajoutés.
  async function ajouterALaFin(t, playlist_id, morceaux) {
    const presents = await t('playlist_morceaux').where({ playlist_id }).select('morceau_id', 'rang')
    const connus = new Set(presents.map((m) => m.morceau_id))
    let rang = presents.reduce((max, m) => Math.max(max, m.rang + 1), 0)
    const lignes = []
    for (const m of morceaux) {
      if (connus.has(m.morceau_id)) continue
      connus.add(m.morceau_id)
      lignes.push({ ...m, playlist_id, rang: rang++, ajoute_le: new Date() })
    }
    if (connus.size > MAX_MORCEAUX) throw requeteInvalide('erreurs.limite')
    if (lignes.length) await t.batchInsert('playlist_morceaux', lignes, 200)
    return lignes.length
  }

  // ---------- Lecture ----------
  app.get('/playlists', membre, (requete) => lirePlaylists(base, { proprietaire_id: requete.utilisateur.id }))

  app.get('/playlists/:id', async (requete) => {
    const lecteurId = requete.utilisateur?.id ?? null
    const id = v.uuid(requete.params.id)
    const ligne = id && (await base('playlists').where({ id }).first())
    const auteur = ligne && (await base('utilisateurs').where({ id: ligne.proprietaire_id }).first('id', 'username', 'photo', 'est_public'))
    const abonne = ligne ? (await statutAbonnement(base, lecteurId, ligne.proprietaire_id)) === 'accepte' : false
    if (!ligne || !peutVoirPlaylist(ligne, auteur, lecteurId, abonne)) throw absente()
    const photo = auteur.photo && peutVoirProfil(auteur, lecteurId, abonne) ? `${config.prefixe}/photos/${auteur.photo}` : null
    const suivie = Boolean(lecteurId && (await base('playlists_suivies').where({ utilisateur_id: lecteurId, playlist_id: id }).first('playlist_id')))
    // De l'auteur, on ne montre que le username et la photo (jamais l'e-mail).
    return { ...(await lire(id)), auteur: { username: auteur.username, photo }, suivie }
  })

  // ---------- Création, modification, suppression ----------
  // Un import peut contenir 2 000 morceaux : on accepte jusqu'à 4 Mo, ici seulement.
  app.post('/playlists', { ...membre, bodyLimit: 4 * 1024 * 1024 }, async (requete, reponse) => {
    const proprietaire_id = requete.utilisateur.id
    const nom = v.nomPlaylist(requete.body?.nom)
    const morceaux = v.morceaux(requete.body?.morceaux ?? [], MAX_MORCEAUX)
    const origine = v.origine(requete.body?.origine ?? 'creee')
    const id = randomUUID()
    const maintenant = new Date()
    await base.transaction(async (t) => {
      const { total } = await t('playlists').where({ proprietaire_id }).count({ total: '*' }).first()
      if (total >= MAX_PLAYLISTS) throw requeteInvalide('erreurs.limite')
      await t('playlists').insert({ id, proprietaire_id, nom, origine, creee_le: maintenant, modifiee_le: maintenant }) // privée par défaut
      await ajouterALaFin(t, id, morceaux)
    })
    reponse.code(201)
    return lire(id)
  })

  app.patch('/playlists/:id', membre, async (requete) => {
    const { nom, estPublique, smart } = requete.body ?? {}
    const changements = {}
    if (nom !== undefined) changements.nom = v.nomPlaylist(nom)
    if (estPublique !== undefined) changements.est_publique = v.booleen(estPublique)
    if (smart !== undefined) changements.smart = v.booleen(smart)
    if (!Object.keys(changements).length) throw requeteInvalide()
    return lire(await modifier(requete, (t, id) => t('playlists').where({ id }).update(changements)))
  })

  app.delete('/playlists/:id', membre, async (requete, reponse) => {
    const id = v.uuid(requete.params.id)
    const supprimees = id ? await base('playlists').where({ id, proprietaire_id: requete.utilisateur.id }).del() : 0
    if (!supprimees) throw absente()
    return reponse.code(204).send()
  })

  // ---------- Morceaux ----------
  app.post('/playlists/:id/morceaux', membre, async (requete) => {
    const morceaux = v.morceaux(requete.body?.morceaux, MAX_MORCEAUX)
    let ajoutes = 0
    const id = await modifier(requete, async (t, playlistId) => {
      ajoutes = await ajouterALaFin(t, playlistId, morceaux)
    })
    return { playlist: await lire(id), ajoutes, doublons: morceaux.length - ajoutes }
  })

  app.delete('/playlists/:id/morceaux', membre, async (requete) => {
    const morceau_id = v.morceauId(requete.query.morceau)
    return lire(await modifier(requete, (t, playlist_id) => t('playlist_morceaux').where({ playlist_id, morceau_id }).del()))
  })

  // Corriger à la main le BPM et la tonalité d'un morceau.
  app.patch('/playlists/:id/morceaux', membre, async (requete) => {
    const morceau_id = v.morceauId(requete.query.morceau)
    const bpm = v.bpm(requete.body?.bpm ?? null)
    const tonalite = v.tonalite(requete.body?.tonalite ?? null)
    const source_bpm = bpm === null && tonalite === null ? null : 'utilisateur'
    const id = await modifier(requete, async (t, playlist_id) => {
      const present = await t('playlist_morceaux').where({ playlist_id, morceau_id }).first('rang')
      if (!present) throw introuvable()
      await t('playlist_morceaux').where({ playlist_id, morceau_id }).update({ bpm, tonalite, source_bpm })
    })
    return lire(id)
  })

  // Déplace le morceau de la position "de" à la position "vers" (à partir de 0).
  app.put('/playlists/:id/ordre', membre, async (requete) => {
    const de = v.indice(requete.body?.de)
    const vers = v.indice(requete.body?.vers)
    const id = await modifier(requete, async (t, playlist_id) => {
      const lignes = await t('playlist_morceaux').where({ playlist_id }).orderBy('rang').select('morceau_id', 'rang')
      if (de >= lignes.length || vers >= lignes.length || de === vers) return
      lignes.splice(vers, 0, ...lignes.splice(de, 1))
      for (const [rang, l] of lignes.entries()) {
        if (l.rang !== rang) await t('playlist_morceaux').where({ playlist_id, morceau_id: l.morceau_id }).update({ rang })
      }
    })
    return lire(id)
  })
}
