// =============================================================
// securite.js — Sessions, protection CSRF et limitation des tentatives.
//
// SESSION : à la connexion, le navigateur reçoit un jeton au hasard dans un
// cookie "HttpOnly" (illisible par le JavaScript de la page). La base ne garde
// que l'EMPREINTE du jeton : une copie de la base ne permet pas de se connecter.
//
// CSRF : un autre site pourrait tenter d'envoyer une action à notre API en
// profitant du cookie du visiteur. Deux contrôles l'en empêchent :
//   1. l'en-tête Origin, ajouté par le navigateur, doit être celui du site ;
//   2. une fois connecté, chaque modification doit porter un jeton que seul
//      notre site a pu lire (en-tête X-CSRF-Token).
// =============================================================
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { ErreurApi, nonConnecte } from './erreurs.js'

const LECTURE = new Set(['GET', 'HEAD', 'OPTIONS'])

// Comparaison à durée constante : le temps de réponse ne révèle rien.
export function memeTexte(a, b) {
  const [x, y] = [a, b].map((t) => createHmac('sha256', 'comparaison').update(String(t ?? '')).digest())
  return timingSafeEqual(x, y)
}

export function creerSecurite(config, base) {
  const { session } = config
  const empreinte = (jeton) => createHmac('sha256', session.secret).update(jeton).digest('hex')
  const jetonCsrf = (empreinteSession) => createHmac('sha256', session.secretCsrf).update(empreinteSession).digest('hex')
  const optionsCookie = { path: '/', httpOnly: true, secure: session.securise, sameSite: session.sameSite }

  return {
    async ouvrirSession(reponse, utilisateurId, transaction = base) {
      const jeton = randomBytes(32).toString('base64url')
      const id = empreinte(jeton)
      const maintenant = Date.now()
      await transaction('sessions').insert({
        id,
        utilisateur_id: utilisateurId,
        creee_le: new Date(maintenant),
        expire_le: new Date(maintenant + session.duree * 1000),
      })
      reponse.setCookie(session.cookie, jeton, { ...optionsCookie, maxAge: session.duree })
      return { id, csrf: jetonCsrf(id) }
    },

    // Qui fait cette demande ? Renseigne requete.session et requete.utilisateur.
    async reconnaitre(requete) {
      requete.session = null
      requete.utilisateur = null
      const jeton = requete.cookies[session.cookie]
      if (!jeton || !/^[\w-]{43}$/.test(jeton)) return
      const id = empreinte(jeton)
      const ligne = await base('sessions as s')
        .join('utilisateurs as u', 'u.id', 's.utilisateur_id')
        .where('s.id', id)
        .andWhere('s.expire_le', '>', new Date())
        .first('u.*')
      if (!ligne) return
      requete.session = { id, csrf: jetonCsrf(id) }
      requete.utilisateur = ligne
    },

    async fermerSession(requete, reponse) {
      if (requete.session) await base('sessions').where('id', requete.session.id).del()
      reponse.clearCookie(session.cookie, optionsCookie)
    },

    controlerOrigine(requete) {
      if (LECTURE.has(requete.method)) return
      if (!config.origines.includes(requete.headers.origin ?? '')) throw new ErreurApi(403, 'erreurs.origine')
      if (requete.session && !memeTexte(requete.headers['x-csrf-token'], requete.session.csrf)) throw new ErreurApi(403, 'erreurs.csrf')
    },

    // À mettre sur les routes réservées aux membres
    async exigerMembre(requete) {
      if (!requete.utilisateur) throw nonConnecte()
    },
  }
}

// Compteur de tentatives, gardé en mémoire (l'API n'a qu'un seul conteneur).
// Il repart de zéro à chaque redémarrage.
export function creerCompteur({ max, fenetreMs, entreesMax = 10000 }) {
  const entrees = new Map()
  return {
    verifier(cle) {
      const e = entrees.get(cle)
      if (e && e.fin > Date.now() && e.nombre >= max) throw new ErreurApi(429, 'erreurs.tropDeTentatives')
    },
    ajouter(cle) {
      const maintenant = Date.now()
      const e = entrees.get(cle)
      if (e && e.fin > maintenant) {
        e.nombre += 1
        return
      }
      if (entrees.size >= entreesMax) for (const [c, v] of entrees) if (v.fin <= maintenant) entrees.delete(c)
      if (entrees.size >= entreesMax) entrees.delete(entrees.keys().next().value) // la plus ancienne
      entrees.set(cle, { nombre: 1, fin: maintenant + fenetreMs })
    },
    oublier: (cle) => entrees.delete(cle),
  }
}
