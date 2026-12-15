// =============================================================
// social.js — Membres, abonnements et playlists suivies.
//
//   GET    /membres?q=…                  chercher un membre (membres connectés)
//   GET    /membres/:username            profil public
//   PUT    /membres/:username/abonnement s'abonner (ou demander)
//   DELETE /membres/:username/abonnement se désabonner (ou annuler la demande)
//   GET    /membres/:username/abonnes    ses abonnés      ┐ si son contenu
//   GET    /membres/:username/abonnements ses abonnements ┘ est visible
//   GET    /abonnements/demandes         demandes reçues
//   PUT    /abonnements/demandes/:username accepter ; DELETE : refuser
//   DELETE /abonnes/:username            retirer un de mes abonnés
//   GET    /notifications                ce qui attend ma réponse (compteurs)
//   GET    /playlists/suivies            playlists que je suis
//   PUT    /playlists/:id/suivi          suivre ; DELETE : ne plus suivre
// =============================================================
import { ErreurApi, introuvable, requeteInvalide } from '../erreurs.js'
import { peutVoirPlaylist, peutVoirProfil, statutInitial } from '../regles/visibilite.js'
import * as v from '../validation.js'
import { lireListes } from './listes.js'
import { lirePlaylists } from './playlists.js'

const MAX_ABONNEMENTS = 5000
const MAX_SUIVIES = 1000
const MAX_LISTE = 500

// Statut de l'abonnement de "abonneId" à "suiviId" : 'accepte', 'en_attente' ou null.
export async function statutAbonnement(base, abonneId, suiviId) {
  if (!abonneId || abonneId === suiviId) return null
  const ligne = await base('abonnements').where({ abonne_id: abonneId, suivi_id: suiviId }).first('statut')
  return ligne?.statut ?? null
}

// Le username vient de l'adresse : un nom impossible ne correspond à personne.
function nomDans(texte) {
  const nom = String(texte ?? '').trim().toLowerCase().replace(/^@/, '')
  return /^[a-z0-9_.]{3,20}$/.test(nom) ? nom : null
}

export default async function social(app, { config, base, securite }) {
  const membre = { preHandler: securite.exigerMembre }
  const photo = (u, visible) => (visible && u.photo ? `${config.prefixe}/photos/${u.photo}` : null)

  async function trouverMembre(texte) {
    const nom = nomDans(texte)
    const u = nom && (await base('utilisateurs').where({ username: nom }).first('id', 'username', 'photo', 'est_public'))
    if (!u) throw introuvable('social.erreurs.introuvable')
    return u
  }

  // Ce qu'on montre d'une liste de membres, du point de vue du lecteur.
  // Jamais l'e-mail. La photo seulement si le lecteur peut voir le profil.
  async function listerMembres(lecteurId, membres) {
    const statuts = new Map()
    if (lecteurId && membres.length) {
      const lignes = await base('abonnements')
        .where({ abonne_id: lecteurId })
        .whereIn('suivi_id', membres.map((u) => u.id))
        .select('suivi_id', 'statut')
      for (const l of lignes) statuts.set(l.suivi_id, l.statut)
    }
    return membres.map((u) => {
      const relation = u.id === lecteurId ? 'moi' : (statuts.get(u.id) ?? null)
      return { username: u.username, estPublic: Boolean(u.est_public), photo: photo(u, peutVoirProfil(u, lecteurId, relation === 'accepte')), relation }
    })
  }

  // Le profil tel que le lecteur a le droit de le voir.
  async function construireProfil(u, lecteurId) {
    const statut = await statutAbonnement(base, lecteurId, u.id)
    const visible = peutVoirProfil(u, lecteurId, statut === 'accepte')
    const compter = async (colonne) =>
      Number((await base('abonnements').where({ [colonne]: u.id, statut: 'accepte' }).count({ n: '*' }).first()).n)
    const profil = {
      username: u.username,
      estPublic: Boolean(u.est_public),
      photo: photo(u, visible),
      relation: u.id === lecteurId ? 'moi' : statut,
      abonnes: await compter('suivi_id'),
      abonnements: await compter('abonne_id'),
      contenuVisible: visible,
    }
    if (!visible) return profil
    // Même pour soi : on montre ce que voient les autres (playlists publiques).
    return { ...profil, playlists: await lirePlaylists(base, { proprietaire_id: u.id, est_publique: 1 }), listes: await lireListes(base, u.id) }
  }

  // ---------- Recherche ----------
  app.get('/membres', membre, async (requete) => {
    const q = String(requete.query.q ?? '').trim().toLowerCase().replace(/^@/, '')
    if (!/^[a-z0-9_.]{1,20}$/.test(q)) return [] // « @l » suffit à chercher
    const lignes = await base('utilisateurs')
      .whereNotNull('username')
      .andWhereNot('id', requete.utilisateur.id)
      .andWhere('username', 'like', `%${q.replaceAll('_', '\\_')}%`)
      // Ceux qui COMMENCENT par le texte d'abord
      .orderByRaw('username LIKE ? DESC, username', [`${q.replaceAll('_', '\\_')}%`])
      .limit(8)
      .select('id', 'username', 'photo', 'est_public')
    return listerMembres(requete.utilisateur.id, lignes)
  })

  // ---------- Profil public (visiteurs compris) ----------
  app.get('/membres/:username', async (requete) => construireProfil(await trouverMembre(requete.params.username), requete.utilisateur?.id ?? null))

  // ---------- S'abonner, se désabonner ----------
  app.put('/membres/:username/abonnement', membre, async (requete) => {
    const moi = requete.utilisateur.id
    const suivi = await trouverMembre(requete.params.username)
    if (suivi.id === moi) throw requeteInvalide('social.erreurs.soiMeme')
    const { n } = await base('abonnements').where({ abonne_id: moi }).count({ n: '*' }).first()
    if (n >= MAX_ABONNEMENTS) throw requeteInvalide('erreurs.limite')
    // "ignore" : déjà abonné (ou demande déjà envoyée), rien ne change.
    await base('abonnements').insert({ abonne_id: moi, suivi_id: suivi.id, statut: statutInitial(suivi), cree_le: new Date() }).onConflict().ignore()
    return construireProfil(suivi, moi)
  })

  app.delete('/membres/:username/abonnement', membre, async (requete) => {
    const suivi = await trouverMembre(requete.params.username)
    await base('abonnements').where({ abonne_id: requete.utilisateur.id, suivi_id: suivi.id }).del()
    return construireProfil(suivi, requete.utilisateur.id)
  })

  // ---------- Listes d'abonnés et d'abonnements ----------
  for (const [chemin, cote, autre] of [['abonnes', 'suivi_id', 'abonne_id'], ['abonnements', 'abonne_id', 'suivi_id']]) {
    app.get(`/membres/:username/${chemin}`, async (requete) => {
      const lecteurId = requete.utilisateur?.id ?? null
      const u = await trouverMembre(requete.params.username)
      const statut = await statutAbonnement(base, lecteurId, u.id)
      if (!peutVoirProfil(u, lecteurId, statut === 'accepte')) throw new ErreurApi(403, 'social.erreurs.prive')
      const membres = await base('abonnements as a')
        .join('utilisateurs as u', 'u.id', `a.${autre}`)
        .where({ [`a.${cote}`]: u.id, 'a.statut': 'accepte' })
        .whereNotNull('u.username')
        .orderBy('u.username')
        .limit(MAX_LISTE)
        .select('u.id', 'u.username', 'u.photo', 'u.est_public')
      return listerMembres(lecteurId, membres)
    })
  }

  // ---------- Demandes reçues ----------
  const lireDemandes = async (moi) =>
    listerMembres(
      moi,
      await base('abonnements as a')
        .join('utilisateurs as u', 'u.id', 'a.abonne_id')
        .where({ 'a.suivi_id': moi, 'a.statut': 'en_attente' })
        .orderBy('a.cree_le', 'desc')
        .limit(MAX_LISTE)
        .select('u.id', 'u.username', 'u.photo', 'u.est_public'),
    )

  app.get('/abonnements/demandes', membre, (requete) => lireDemandes(requete.utilisateur.id))

  app.put('/abonnements/demandes/:username', membre, async (requete) => {
    const moi = requete.utilisateur.id
    const demandeur = await trouverMembre(requete.params.username)
    const n = await base('abonnements').where({ abonne_id: demandeur.id, suivi_id: moi, statut: 'en_attente' }).update({ statut: 'accepte' })
    if (!n) throw introuvable('social.erreurs.demande')
    return lireDemandes(moi)
  })

  app.delete('/abonnements/demandes/:username', membre, async (requete) => {
    const moi = requete.utilisateur.id
    const demandeur = await trouverMembre(requete.params.username)
    await base('abonnements').where({ abonne_id: demandeur.id, suivi_id: moi, statut: 'en_attente' }).del()
    return lireDemandes(moi)
  })

  // Retirer un abonné : il ne voit plus mon profil privé.
  app.delete('/abonnes/:username', membre, async (requete, reponse) => {
    const abonne = await trouverMembre(requete.params.username)
    await base('abonnements').where({ abonne_id: abonne.id, suivi_id: requete.utilisateur.id }).del()
    return reponse.code(204).send()
  })

  // ---------- Notifications ----------
  // Dans l'application seulement (aucun e-mail). Ce sont les choses qui
  // attendent MA réponse : demandes d'abonnement reçues et invitations à
  // collaborer. On les compte à partir des tables elles-mêmes : une demande
  // acceptée ou refusée disparaît du compte toute seule, sans table de
  // notifications à tenir à jour. Lu souvent (pastille de la navigation) :
  // deux comptages sur index, rien de plus.
  app.get('/notifications', membre, async (requete) => {
    const moi = requete.utilisateur.id
    const compter = async (requeteSql) => Number((await requeteSql.count({ n: '*' }).first()).n)
    const demandes = await compter(base('abonnements').where({ suivi_id: moi, statut: 'en_attente' }))
    const invitations = await compter(base('playlist_collaborateurs').where({ utilisateur_id: moi, statut: 'en_attente' }))
    return { demandes, invitations, total: demandes + invitations }
  })

  // ---------- Playlists suivies ----------
  app.get('/playlists/suivies', membre, async (requete) => {
    const moi = requete.utilisateur.id
    const lignes = await base('playlists_suivies as s')
      .join('playlists as p', 'p.id', 's.playlist_id')
      .join('utilisateurs as u', 'u.id', 'p.proprietaire_id')
      .where('s.utilisateur_id', moi)
      .orderBy('s.suivie_le', 'desc')
      .select('p.id', 'p.proprietaire_id', 'p.est_publique', 'u.id as auteur_id', 'u.username', 'u.est_public')
    const acceptes = new Set(
      (await base('abonnements').where({ abonne_id: moi, statut: 'accepte' }).whereIn('suivi_id', lignes.map((l) => l.auteur_id)).select('suivi_id')).map((a) => a.suivi_id),
    )
    const visibles = lignes.filter((l) => peutVoirPlaylist(l, { id: l.auteur_id, est_public: l.est_public }, moi, acceptes.has(l.auteur_id)))
    const completes = new Map((visibles.length ? await lirePlaylists(base, (q) => q.whereIn('id', visibles.map((l) => l.id))) : []).map((p) => [p.id, p]))
    // Une playlist repassée en privé reste dans la liste, « Indisponible », sans son contenu.
    return lignes.map((l) =>
      completes.has(l.id) ? { ...completes.get(l.id), auteur: { username: l.username }, disponible: true } : { id: l.id, auteur: { username: l.username }, disponible: false },
    )
  })

  app.put('/playlists/:id/suivi', membre, async (requete) => {
    const moi = requete.utilisateur.id
    const id = v.uuid(requete.params.id)
    const p = id && (await base('playlists').where({ id }).first())
    const auteur = p && (await base('utilisateurs').where({ id: p.proprietaire_id }).first('id', 'est_public'))
    if (!p || !peutVoirPlaylist(p, auteur, moi, (await statutAbonnement(base, moi, p.proprietaire_id)) === 'accepte')) throw introuvable('playlists.erreurs.introuvable')
    if (p.proprietaire_id === moi) throw requeteInvalide('social.erreurs.soiMeme')
    const { n } = await base('playlists_suivies').where({ utilisateur_id: moi }).count({ n: '*' }).first()
    if (n >= MAX_SUIVIES) throw requeteInvalide('erreurs.limite')
    await base('playlists_suivies').insert({ utilisateur_id: moi, playlist_id: id, suivie_le: new Date() }).onConflict().ignore()
    return { suivie: true }
  })

  app.delete('/playlists/:id/suivi', membre, async (requete) => {
    const id = v.uuid(requete.params.id)
    if (id) await base('playlists_suivies').where({ utilisateur_id: requete.utilisateur.id, playlist_id: id }).del()
    return { suivie: false }
  })
}
