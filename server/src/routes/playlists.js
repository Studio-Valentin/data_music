// =============================================================
// playlists.js — Playlists : lire, créer, modifier, réordonner.
//
// Une playlist qu'on n'a pas le droit de voir répond "introuvable" (404),
// exactement comme si elle n'existait pas : on ne révèle rien.
//
// Playlists COLLABORATIVES : l'auteur invite un de ses abonnés ou un membre
// au profil public. L'invité ACCEPTE (ou refuse) depuis son profil ; une fois
// accepté, il peut ajouter, retirer et réordonner les morceaux.
//   PUT    /playlists/:id/collaborateurs/:username  inviter (l'auteur)
//   DELETE /playlists/:id/collaborateurs/:username  retirer ou annuler l'invitation
//                                                   (l'auteur), ou quitter (l'invité lui-même)
//   GET    /invitations                             mes invitations en attente
//   PUT    /invitations/:id                         accepter ; DELETE : refuser
// =============================================================
import { randomUUID } from 'node:crypto'
import * as v from '../validation.js'
import { introuvable, requeteInvalide } from '../erreurs.js'
import { peutInviterCollaborateur, peutModifierMorceaux, peutModifierPlaylist, peutVoirPlaylist, peutVoirProfil } from '../regles/visibilite.js'
import { statutAbonnement } from './social.js'

const MAX_PLAYLISTS = 500
const MAX_MORCEAUX = 2000
const MAX_COLLABORATEURS = 20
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
  ajoutePar: m.ajoute_par_nom ?? null, // username de qui l'a ajouté (playlists collaboratives)
})

// Le lien de "utilisateurId" avec cette playlist : 'accepte' (il collabore),
// 'en_attente' (invité, pas encore répondu) ou null.
async function statutCollaboration(base, playlistId, utilisateurId) {
  if (!utilisateurId) return null
  const ligne = await base('playlist_collaborateurs').where({ playlist_id: playlistId, utilisateur_id: utilisateurId }).first('statut')
  return ligne?.statut ?? null
}

// Est-ce que "utilisateurId" collabore à cette playlist (invitation ACCEPTÉE) ?
export async function estCollaborateur(base, playlistId, utilisateurId) {
  return (await statutCollaboration(base, playlistId, utilisateurId)) === 'accepte'
}

// "lecteurId" (facultatif) : si c'est l'auteur d'une playlist, on y ajoute
// "invitations", les membres invités qui n'ont pas encore répondu. Personne
// d'autre ne les voit.
export async function lirePlaylists(base, condition, lecteurId = null) {
  const playlists = await base('playlists').where(condition).orderBy([{ column: 'modifiee_le', order: 'desc' }, 'id'])
  if (!playlists.length) return []
  const ids = playlists.map((p) => p.id)
  // Les morceaux, avec le username de qui les a ajoutés
  const lignes = await base('playlist_morceaux as m')
    .leftJoin('utilisateurs as u', 'u.id', 'm.ajoute_par')
    .whereIn('m.playlist_id', ids)
    .orderBy([{ column: 'm.playlist_id' }, { column: 'm.rang' }])
    .select('m.*', 'u.username as ajoute_par_nom')
  const parPlaylist = new Map(playlists.map((p) => [p.id, []]))
  for (const l of lignes) parPlaylist.get(l.playlist_id)?.push(versMorceau(l))
  // Nombre d'abonnés de chaque playlist (membres qui la suivent), en une requête
  const abonnes = new Map(
    (await base('playlists_suivies').whereIn('playlist_id', ids).groupBy('playlist_id').select('playlist_id').count({ n: '*' })).map((l) => [l.playlist_id, Number(l.n)]),
  )
  // Collaborateurs (acceptés) et invitations en attente : seulement le
  // username (jamais l'e-mail)
  const collaborateurs = new Map(playlists.map((p) => [p.id, []]))
  const invitations = new Map(playlists.map((p) => [p.id, []]))
  const liens = await base('playlist_collaborateurs as c')
    .join('utilisateurs as u', 'u.id', 'c.utilisateur_id')
    .whereIn('c.playlist_id', ids)
    .orderBy([{ column: 'c.ajoute_le' }, { column: 'u.username' }])
    .select('c.playlist_id', 'c.statut', 'u.username')
  for (const l of liens) (l.statut === 'accepte' ? collaborateurs : invitations).get(l.playlist_id)?.push({ username: l.username })
  return playlists.map((p) => ({
    id: p.id,
    proprietaireId: p.proprietaire_id,
    nom: p.nom,
    description: p.description ?? null,
    estPublique: Boolean(p.est_publique),
    smart: Boolean(p.smart), // ordre « smart » demandé par l'auteur (calculé à l'affichage)
    origine: p.origine,
    creeLe: p.creee_le,
    modifieLe: p.modifiee_le,
    morceaux: parPlaylist.get(p.id),
    abonnes: abonnes.get(p.id) ?? 0,
    collaborateurs: collaborateurs.get(p.id),
    ...(lecteurId && p.proprietaire_id === lecteurId ? { invitations: invitations.get(p.id) } : {}),
  }))
}

export default async function playlists(app, { config, base, securite }) {
  const membre = { preHandler: securite.exigerMembre }
  // "lecteurId" : l'auteur y voit aussi ses invitations en attente
  const lire = async (id, lecteurId = null) => (await lirePlaylists(base, { id }, lecteurId))[0]

  // Modifie UNE playlist. La ligne est verrouillée pendant l'opération :
  // deux modifications simultanées (l'auteur et un collaborateur…) passent
  // l'une après l'autre.
  // niveau 'proprietaire' : nom, visibilité, smart ; 'morceaux' : aussi les collaborateurs.
  async function modifier(requete, action, niveau = 'proprietaire') {
    const id = v.uuid(requete.params.id)
    const moi = requete.utilisateur.id
    await base.transaction(async (t) => {
      const p = id && (await t('playlists').where({ id }).forUpdate().first())
      const autorise =
        p && (niveau === 'morceaux' ? peutModifierMorceaux(p, moi, await estCollaborateur(t, id, moi)) : peutModifierPlaylist(p, moi))
      if (!autorise) throw absente()
      await action(t, id)
      await t('playlists').where({ id }).update({ modifiee_le: new Date() })
    })
    return id
  }

  // Ajoute à la fin, sans doublon. Renvoie le nombre de morceaux ajoutés.
  // "ajoute_par" : le membre qui ajoute (affiché dans une playlist collaborative).
  async function ajouterALaFin(t, playlist_id, morceaux, ajoute_par) {
    const presents = await t('playlist_morceaux').where({ playlist_id }).select('morceau_id', 'rang')
    const connus = new Set(presents.map((m) => m.morceau_id))
    let rang = presents.reduce((max, m) => Math.max(max, m.rang + 1), 0)
    const lignes = []
    for (const m of morceaux) {
      if (connus.has(m.morceau_id)) continue
      connus.add(m.morceau_id)
      lignes.push({ ...m, playlist_id, rang: rang++, ajoute_le: new Date(), ajoute_par })
    }
    if (connus.size > MAX_MORCEAUX) throw requeteInvalide('erreurs.limite')
    if (lignes.length) await t.batchInsert('playlist_morceaux', lignes, 200)
    return lignes.length
  }

  // ---------- Lecture ----------
  // Mes playlists ET celles auxquelles je collabore (avec leur auteur).
  app.get('/playlists', membre, async (requete) => {
    const moi = requete.utilisateur.id
    const liste = await lirePlaylists(
      base,
      (q) => q.where('proprietaire_id', moi).orWhereIn('id', base('playlist_collaborateurs').where({ utilisateur_id: moi, statut: 'accepte' }).select('playlist_id')),
      moi,
    )
    const autres = [...new Set(liste.filter((p) => p.proprietaireId !== moi).map((p) => p.proprietaireId))]
    const noms = new Map((autres.length ? await base('utilisateurs').whereIn('id', autres).select('id', 'username') : []).map((u) => [u.id, u.username]))
    return liste.map((p) => (p.proprietaireId === moi ? p : { ...p, auteur: { username: noms.get(p.proprietaireId) }, collaborative: true }))
  })

  // ---------- Playlists publiques du moment (accueil) ----------
  // Ouvert à tous, même sans compte. On ne montre que ce qu'un visiteur a
  // déjà le droit de voir (règle peutVoirPlaylist) : une playlist PUBLIQUE
  // dont l'auteur a un profil PUBLIC. Les playlists vides sont écartées.
  // « Du moment » : les plus récemment modifiées d'abord.
  // Pour chacune : nom, auteur (username seul), nombre de morceaux et les
  // 4 premiers morceaux (pour la couverture), pas toute la liste.
  app.get('/playlists/publiques', async (requete) => {
    const limite = Math.min(24, Math.max(1, Number.parseInt(requete.query.limite, 10) || 8))
    const lignes = await base('playlists as p')
      .join('utilisateurs as u', 'u.id', 'p.proprietaire_id')
      .where({ 'p.est_publique': true, 'u.est_public': true })
      .whereNotNull('u.username')
      .whereExists(base('playlist_morceaux as m').whereRaw('m.playlist_id = p.id').select('m.playlist_id'))
      .orderBy([{ column: 'p.modifiee_le', order: 'desc' }, { column: 'p.id' }])
      .limit(limite)
      .select('p.id', 'p.nom', 'p.description', 'p.origine', 'p.modifiee_le', 'u.username')
    if (!lignes.length) return []
    const ids = lignes.map((l) => l.id)
    const nombres = new Map(
      (await base('playlist_morceaux').whereIn('playlist_id', ids).groupBy('playlist_id').select('playlist_id').count({ n: '*' })).map((l) => [l.playlist_id, Number(l.n)]),
    )
    // Les 4 premiers morceaux de chaque playlist (numérotés dans l'ordre de la playlist)
    const numerotes = base('playlist_morceaux')
      .whereIn('playlist_id', ids)
      .select('*', base.raw('ROW_NUMBER() OVER (PARTITION BY playlist_id ORDER BY rang) AS numero'))
    const premiers = await base.from(numerotes.as('x')).where('numero', '<=', 4).orderBy([{ column: 'playlist_id' }, { column: 'numero' }])
    const parPlaylist = new Map(ids.map((id) => [id, []]))
    for (const m of premiers) parPlaylist.get(m.playlist_id).push(versMorceau(m))
    return lignes.map((l) => ({
      id: l.id,
      nom: l.nom,
      description: l.description ?? null,
      origine: l.origine,
      modifieLe: l.modifiee_le,
      auteur: { username: l.username },
      nbMorceaux: nombres.get(l.id) ?? 0,
      morceaux: parPlaylist.get(l.id),
    }))
  })

  app.get('/playlists/:id', async (requete) => {
    const lecteurId = requete.utilisateur?.id ?? null
    const id = v.uuid(requete.params.id)
    const ligne = id && (await base('playlists').where({ id }).first())
    const auteur = ligne && (await base('utilisateurs').where({ id: ligne.proprietaire_id }).first('id', 'username', 'photo', 'est_public'))
    const abonne = ligne ? (await statutAbonnement(base, lecteurId, ligne.proprietaire_id)) === 'accepte' : false
    // Collaborateur accepté, ou invité qui n'a pas encore répondu (il peut la voir avant de décider)
    const lien = ligne ? await statutCollaboration(base, id, lecteurId) : null
    if (!ligne || !peutVoirPlaylist(ligne, auteur, lecteurId, abonne, Boolean(lien))) throw absente()
    const photo = auteur.photo && peutVoirProfil(auteur, lecteurId, abonne) ? `${config.prefixe}/photos/${auteur.photo}` : null
    const suivie = Boolean(lecteurId && (await base('playlists_suivies').where({ utilisateur_id: lecteurId, playlist_id: id }).first('playlist_id')))
    // De l'auteur, on ne montre que le username et la photo (jamais l'e-mail).
    // collaborative : je peux modifier ses morceaux ; invitation : on m'invite à le faire
    return { ...(await lire(id, lecteurId)), auteur: { username: auteur.username, photo }, suivie, collaborative: lien === 'accepte', invitation: lien === 'en_attente' }
  })

  // ---------- Création, modification, suppression ----------
  // Un import peut contenir 2 000 morceaux : on accepte jusqu'à 4 Mo, ici seulement.
  app.post('/playlists', { ...membre, bodyLimit: 4 * 1024 * 1024 }, async (requete, reponse) => {
    const proprietaire_id = requete.utilisateur.id
    const nom = v.nomPlaylist(requete.body?.nom)
    const morceaux = v.morceaux(requete.body?.morceaux ?? [], MAX_MORCEAUX)
    const origine = v.origine(requete.body?.origine ?? 'creee')
    const description = v.descriptionPlaylist(requete.body?.description ?? null)
    // Publique ou privée : choisie dans la fenêtre « Nouvelle playlist » (publique
    // par défaut côté site). Sans précision (imports), elle reste privée.
    const est_publique = requete.body?.estPublique === undefined ? false : v.booleen(requete.body.estPublique)
    const id = randomUUID()
    const maintenant = new Date()
    await base.transaction(async (t) => {
      const { total } = await t('playlists').where({ proprietaire_id }).count({ total: '*' }).first()
      if (total >= MAX_PLAYLISTS) throw requeteInvalide('erreurs.limite')
      await t('playlists').insert({ id, proprietaire_id, nom, description, origine, est_publique, creee_le: maintenant, modifiee_le: maintenant })
      await ajouterALaFin(t, id, morceaux, proprietaire_id)
    })
    reponse.code(201)
    return lire(id, proprietaire_id)
  })

  app.patch('/playlists/:id', membre, async (requete) => {
    const { nom, description, estPublique, smart } = requete.body ?? {}
    const changements = {}
    if (nom !== undefined) changements.nom = v.nomPlaylist(nom)
    if (description !== undefined) changements.description = v.descriptionPlaylist(description)
    if (estPublique !== undefined) changements.est_publique = v.booleen(estPublique)
    if (smart !== undefined) changements.smart = v.booleen(smart)
    if (!Object.keys(changements).length) throw requeteInvalide()
    return lire(await modifier(requete, (t, id) => t('playlists').where({ id }).update(changements)), requete.utilisateur.id)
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
    const id = await modifier(
      requete,
      async (t, playlistId) => {
        ajoutes = await ajouterALaFin(t, playlistId, morceaux, requete.utilisateur.id)
      },
      'morceaux',
    )
    return { playlist: await lire(id, requete.utilisateur.id), ajoutes, doublons: morceaux.length - ajoutes }
  })

  app.delete('/playlists/:id/morceaux', membre, async (requete) => {
    const morceau_id = v.morceauId(requete.query.morceau)
    return lire(await modifier(requete, (t, playlist_id) => t('playlist_morceaux').where({ playlist_id, morceau_id }).del(), 'morceaux'), requete.utilisateur.id)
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
    }, 'morceaux')
    return lire(id, requete.utilisateur.id)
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
    }, 'morceaux')
    return lire(id, requete.utilisateur.id)
  })

  // ---------- Collaborateurs ----------
  async function membreNomme(texte) {
    const nom = String(texte ?? '').trim().toLowerCase().replace(/^@/, '')
    const u = /^[a-z0-9_.]{3,20}$/.test(nom) && (await base('utilisateurs').where({ username: nom }).first('id', 'username', 'est_public'))
    if (!u) throw introuvable('social.erreurs.introuvable')
    return u
  }

  // Inviter un de MES abonnés acceptés, ou un membre au profil public.
  // L'invitation reste « en attente » jusqu'à sa réponse (voir /invitations).
  app.put('/playlists/:id/collaborateurs/:username', membre, async (requete) => {
    const moi = requete.utilisateur.id
    const invite = await membreNomme(requete.params.username)
    const id = await modifier(requete, async (t, playlist_id) => {
      const abonne = (await statutAbonnement(t, invite.id, moi)) === 'accepte'
      if (!peutInviterCollaborateur(moi, invite, abonne)) throw requeteInvalide('playlist.collaborateurs.erreurs.nonInvitable')
      const { n } = await t('playlist_collaborateurs').where({ playlist_id }).count({ n: '*' }).first()
      if (n >= MAX_COLLABORATEURS) throw requeteInvalide('erreurs.limite')
      // "ignore" : déjà invité (ou déjà collaborateur), rien ne change.
      await t('playlist_collaborateurs').insert({ playlist_id, utilisateur_id: invite.id, statut: 'en_attente', ajoute_le: new Date() }).onConflict().ignore()
    })
    return lire(id, moi)
  })

  // L'auteur retire un collaborateur ou annule une invitation ; l'invité
  // quitte la playlist (ou refuse l'invitation).
  app.delete('/playlists/:id/collaborateurs/:username', membre, async (requete, reponse) => {
    const moi = requete.utilisateur.id
    const id = v.uuid(requete.params.id)
    const cible = await membreNomme(requete.params.username)
    const p = id && (await base('playlists').where({ id }).first('id', 'proprietaire_id'))
    const proprietaire = p && peutModifierPlaylist(p, moi)
    const moiMeme = p && cible.id === moi && Boolean(await statutCollaboration(base, id, moi))
    if (!proprietaire && !moiMeme) throw absente()
    if (cible.id === p.proprietaire_id) throw requeteInvalide('playlist.collaborateurs.erreurs.auteur')
    await base('playlist_collaborateurs').where({ playlist_id: id, utilisateur_id: cible.id }).del()
    // Celui qui quitte n'a plus accès (si elle est privée) : on ne lui renvoie rien
    if (moiMeme) return reponse.code(204).send()
    return lire(id, moi)
  })

  // ---------- Mes invitations (côté invité) ----------
  // Les playlists auxquelles on m'invite, avec leur auteur, les plus récentes
  // d'abord. L'invité voit la playlist même privée, pour décider.
  app.get('/invitations', membre, async (requete) => {
    const moi = requete.utilisateur.id
    const lignes = await base('playlist_collaborateurs as c')
      .join('playlists as p', 'p.id', 'c.playlist_id')
      .join('utilisateurs as u', 'u.id', 'p.proprietaire_id')
      .where({ 'c.utilisateur_id': moi, 'c.statut': 'en_attente' })
      .orderBy('c.ajoute_le', 'desc')
      .limit(MAX_PLAYLISTS)
      .select('p.id', 'c.ajoute_le', 'u.username')
    if (!lignes.length) return []
    const playlists = new Map((await lirePlaylists(base, (q) => q.whereIn('id', lignes.map((l) => l.id)))).map((p) => [p.id, p]))
    return lignes.map((l) => ({ ...playlists.get(l.id), auteur: { username: l.username }, inviteLe: l.ajoute_le }))
  })

  // Accepter : je deviens collaborateur, la playlist rejoint « Mes playlists ».
  app.put('/invitations/:id', membre, async (requete) => {
    const moi = requete.utilisateur.id
    const id = v.uuid(requete.params.id)
    const n = id ? await base('playlist_collaborateurs').where({ playlist_id: id, utilisateur_id: moi, statut: 'en_attente' }).update({ statut: 'accepte' }) : 0
    if (!n) throw introuvable('playlist.collaborateurs.erreurs.invitation')
    return { acceptee: true }
  })

  // Refuser : l'invitation disparaît (l'auteur pourra réinviter).
  app.delete('/invitations/:id', membre, async (requete, reponse) => {
    const id = v.uuid(requete.params.id)
    if (id) await base('playlist_collaborateurs').where({ playlist_id: id, utilisateur_id: requete.utilisateur.id, statut: 'en_attente' }).del()
    return reponse.code(204).send()
  })
}
