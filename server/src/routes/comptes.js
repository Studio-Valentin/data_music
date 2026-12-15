// =============================================================
// comptes.js — Inscription, connexion, profil, photo, suppression.
// =============================================================
import { randomUUID } from 'node:crypto'
import * as v from '../validation.js'
import { ErreurApi, introuvable, requeteInvalide } from '../erreurs.js'
import { estDoublon } from '../base.js'
import { hacher, verifier } from '../motsDePasse.js'
import { creerCompteur, memeTexte } from '../securite.js'
import { peutVoirProfil } from '../regles/visibilite.js'
import { statutAbonnement } from './social.js'
import { NOM_PHOTO, TYPES } from '../photos.js'
import { lirePlaylists } from './playlists.js'
import { lireListes } from './listes.js'

const PREFIXE_GENERIQUE = 'username'

export default async function comptes(app, { config, base, securite, photos }) {
  const membre = { preHandler: securite.exigerMembre }
  const { limites } = config
  const parAdresse = creerCompteur({ max: limites.connexionParAdresse, fenetreMs: limites.fenetreMs })
  const parCompte = creerCompteur({ max: limites.connexionParCompte, fenetreMs: limites.fenetreMs })

  // Ce que le membre connecté reçoit sur lui-même : jamais l'empreinte du mot de passe.
  const versSite = (u) => ({
    id: u.id,
    email: u.email,
    fournisseur: 'email',
    creeLe: u.cree_le,
    username: u.username,
    estPublic: Boolean(u.est_public),
    photo: u.photo ? `${config.prefixe}/photos/${u.photo}` : null,
  })
  const relire = async (id) => versSite(await base('utilisateurs').where({ id }).first())

  // ---------- Session ----------
  // Appelée au démarrage du site : "qui suis-je ?"
  app.get('/session', async (requete) => ({
    utilisateur: requete.utilisateur ? versSite(requete.utilisateur) : null,
    csrf: requete.session?.csrf ?? null,
    inscriptionOuverte: Boolean(config.invitation),
  }))

  app.post('/inscription', async (requete, reponse) => {
    parAdresse.verifier(requete.ip)
    if (!config.invitation) throw new ErreurApi(403, 'auth.erreurs.inscriptionFermee')
    const { invitation, ...corps } = requete.body ?? {}
    if (typeof invitation !== 'string' || !memeTexte(invitation.trim(), config.invitation)) {
      parAdresse.ajouter(requete.ip)
      throw new ErreurApi(403, 'auth.erreurs.invitation')
    }
    const email = v.email(corps.email)
    const motDePasse = v.nouveauMotDePasse(corps.motDePasse)
    parAdresse.ajouter(requete.ip)
    const ligne = { id: randomUUID(), email, mot_de_passe: await hacher(motDePasse), cree_le: new Date() }
    try {
      await base('utilisateurs').insert(ligne) // privé par défaut, sans username
    } catch (e) {
      if (estDoublon(e)) throw new ErreurApi(409, 'auth.erreurs.emailPris')
      throw e
    }
    if (requete.session) await base('sessions').where('id', requete.session.id).del()
    const { csrf } = await securite.ouvrirSession(reponse, ligne.id)
    return { utilisateur: await relire(ligne.id), csrf }
  })

  app.post('/connexion', async (requete, reponse) => {
    const email = v.email(requete.body?.email)
    // Compté par compte ET par adresse : quelqu'un d'autre ne peut pas
    // bloquer la connexion d'un membre depuis une autre adresse.
    const cle = `${email} ${requete.ip}`
    parAdresse.verifier(requete.ip)
    parCompte.verifier(cle)
    // Compté AVANT le calcul : des essais simultanés ne passent pas entre les mailles.
    parAdresse.ajouter(requete.ip)
    parCompte.ajouter(cle)
    const u = await base('utilisateurs').where({ email }).first()
    const juste = await verifier(u?.mot_de_passe, v.motDePasseSaisi(requete.body?.motDePasse))
    if (!juste) throw new ErreurApi(401, 'auth.erreurs.identifiants') // volontairement vague
    parCompte.oublier(cle)
    // Nouveau jeton à chaque connexion ; l'ancienne session de ce navigateur est fermée.
    if (requete.session) await base('sessions').where('id', requete.session.id).del()
    const { csrf } = await securite.ouvrirSession(reponse, u.id)
    return { utilisateur: versSite(u), csrf }
  })

  app.post('/deconnexion', async (requete, reponse) => {
    await securite.fermerSession(requete, reponse)
    return reponse.code(204).send()
  })

  // ---------- Username ----------
  app.get('/usernames/:nom', membre, async (requete) => {
    const nom = String(requete.params.nom).trim().toLowerCase()
    if (requete.utilisateur.username === nom) return { ok: true, code: 'username.etats.actuel' }
    try {
      v.username(nom)
    } catch (e) {
      if (e instanceof ErreurApi) return { ok: false, code: e.code }
      throw e
    }
    const pris = await base('utilisateurs').where({ username: nom }).first('id')
    return pris ? { ok: false, code: 'username.etats.pris' } : { ok: true, code: 'username.etats.disponible' }
  })

  app.put('/profil/username', membre, async (requete) => {
    const nom = v.username(requete.body?.username)
    try {
      await base('utilisateurs').where({ id: requete.utilisateur.id }).update({ username: nom })
    } catch (e) {
      // C'est la base qui tranche si deux personnes demandent le même nom.
      if (estDoublon(e)) throw new ErreurApi(409, 'username.etats.pris')
      throw e
    }
    return { utilisateur: await relire(requete.utilisateur.id) }
  })

  // "Passer cette étape" : username01, username02…
  app.post('/profil/username/passer', membre, async (requete) => {
    const { id, username } = requete.utilisateur
    if (username) return { utilisateur: await relire(id) }
    for (let essai = 0; essai < 10; essai += 1) {
      const [[{ dernier }]] = await base.raw(
        "SELECT COALESCE(MAX(CAST(SUBSTRING(username, 9) AS UNSIGNED)), 0) AS dernier FROM utilisateurs WHERE username REGEXP '^username[0-9]{2,9}$'",
      )
      const nom = PREFIXE_GENERIQUE + String(Number(dernier) + 1).padStart(2, '0')
      try {
        await base('utilisateurs').where({ id }).whereNull('username').update({ username: nom })
        return { utilisateur: await relire(id) }
      } catch (e) {
        if (!estDoublon(e)) throw e // pris entre-temps : on réessaie avec le suivant
      }
    }
    throw new ErreurApi(503, 'erreurs.surcharge')
  })

  // ---------- Profil ----------
  app.patch('/profil', membre, async (requete) => {
    const estPublic = v.booleen(requete.body?.estPublic)
    await base.transaction(async (t) => {
      await t('utilisateurs').where({ id: requete.utilisateur.id }).update({ est_public: estPublic })
      // Profil devenu public : les demandes en attente sont acceptées.
      if (estPublic) await t('abonnements').where({ suivi_id: requete.utilisateur.id, statut: 'en_attente' }).update({ statut: 'accepte' })
    })
    return { utilisateur: await relire(requete.utilisateur.id) }
  })

  app.put('/profil/photo', { ...membre, bodyLimit: config.photos.poidsMax }, async (requete) => {
    const { id } = requete.utilisateur
    const nom = await photos.enregistrer(requete.body)
    let ancienne
    try {
      ancienne = await changerPhoto(id, nom)
    } catch (e) {
      await photos.supprimer(nom)
      throw e
    }
    await photos.supprimer(ancienne)
    return { utilisateur: await relire(id) }
  })

  app.delete('/profil/photo', membre, async (requete) => {
    const { id } = requete.utilisateur
    await photos.supprimer(await changerPhoto(id, null))
    return { utilisateur: await relire(id) }
  })

  // Remplace le nom de la photo et renvoie l'ancien (la ligne est verrouillée).
  const changerPhoto = (id, nom) =>
    base.transaction(async (t) => {
      const ligne = await t('utilisateurs').where({ id }).forUpdate().first('photo')
      if (!ligne) throw introuvable()
      await t('utilisateurs').where({ id }).update({ photo: nom })
      return ligne.photo
    })

  app.get('/photos/:nom', async (requete, reponse) => {
    const { nom } = requete.params
    if (!NOM_PHOTO.test(nom)) throw introuvable()
    const auteur = await base('utilisateurs').where({ photo: nom }).first('id', 'est_public')
    const lecteurId = requete.utilisateur?.id ?? null
    const abonne = auteur ? (await statutAbonnement(base, lecteurId, auteur.id)) === 'accepte' : false
    if (!auteur || !peutVoirProfil(auteur, lecteurId, abonne)) throw introuvable()
    const octets = await photos.lire(nom)
    if (!octets) throw introuvable()
    return reponse
      .header('cache-control', 'private, max-age=300')
      .header('content-security-policy', "default-src 'none'")
      .type(TYPES[nom.split('.')[1]])
      .send(octets)
  })

  app.put('/profil/mot-de-passe', membre, async (requete) => {
    const { id, mot_de_passe: empreinte } = requete.utilisateur
    const cle = `mdp ${id}`
    parCompte.verifier(cle)
    parCompte.ajouter(cle)
    if (!(await verifier(empreinte, v.motDePasseSaisi(requete.body?.ancien)))) throw new ErreurApi(400, 'auth.erreurs.ancienIncorrect')
    parCompte.oublier(cle)
    const nouvelle = await hacher(v.nouveauMotDePasse(requete.body?.nouveau))
    await base.transaction(async (t) => {
      await t('utilisateurs').where({ id }).update({ mot_de_passe: nouvelle })
      // Les autres appareils sont déconnectés : utile si quelqu'un connaissait l'ancien.
      await t('sessions').where({ utilisateur_id: id }).whereNot('id', requete.session.id).del()
    })
    return { ok: true }
  })

  // ---------- Mes données (RGPD) ----------
  app.get('/compte/export', membre, async (requete, reponse) => {
    const { id } = requete.utilisateur
    reponse.header('content-disposition', 'attachment; filename="moodio-mes-donnees.json"')
    return {
      compte: await relire(id),
      listes: await lireListes(base, id),
      playlists: await lirePlaylists(base, { proprietaire_id: id }),
      abonnements: await base('abonnements as a').join('utilisateurs as u', 'u.id', 'a.suivi_id').where('a.abonne_id', id).select('u.username', 'a.statut', 'a.cree_le'),
      abonnes: await base('abonnements as a').join('utilisateurs as u', 'u.id', 'a.abonne_id').where('a.suivi_id', id).select('u.username', 'a.statut', 'a.cree_le'),
      playlistsSuivies: await base('playlists_suivies').where({ utilisateur_id: id }).select('playlist_id', 'suivie_le'),
      // Playlists d'autres membres auxquelles je collabore (ou suis invité)
      collaborations: await base('playlist_collaborateurs').where({ utilisateur_id: id }).select('playlist_id', 'statut', 'ajoute_le'),
      videosProposees: await base('videos_proposees').where({ utilisateur_id: id }).select('morceau_id', 'video_id', 'proposee_le'),
      retours: await base('retours').where({ utilisateur_id: id }).orderBy('cree_le').select('type', 'message', 'page', 'repere_x', 'repere_y', 'repere_cible', 'cree_le'),
    }
  })

  app.delete('/compte', membre, async (requete, reponse) => {
    const { id, photo } = requete.utilisateur
    await base('utilisateurs').where({ id }).del() // le reste suit (ON DELETE CASCADE)
    await photos.supprimer(photo)
    await securite.fermerSession(requete, reponse)
    return reponse.code(204).send()
  })

  // Corps de demande "image" : reçu tel quel, en octets.
  app.addContentTypeParser(['image/webp', 'image/jpeg'], { parseAs: 'buffer' }, async (_requete, octets) => {
    if (!octets.length) throw requeteInvalide('profil.photo.erreurs.format')
    return octets
  })
}
