// =============================================================
// api/auth.js — Comptes, sur le serveur (routes : server/src/routes/comptes.js).
// =============================================================
import { normaliserUsername, verifierRegles } from '../usernames'
import { appel, memoriserSession } from './client'

// Au démarrage du site : qui est connecté ?
export async function chargerSession() {
  return memoriserSession(await appel('GET', '/session'))
}

export async function inscription(email, motDePasse, invitation) {
  return memoriserSession(await appel('POST', '/inscription', { email, motDePasse, invitation }))
}

export async function connexion(email, motDePasse) {
  return memoriserSession(await appel('POST', '/connexion', { email, motDePasse }))
}

export async function deconnexion() {
  await appel('POST', '/deconnexion')
  memoriserSession(null)
}

export async function supprimerCompte() {
  await appel('DELETE', '/compte')
  memoriserSession(null)
}

// Pas encore disponibles : les boutons sont masqués (passe 2B).
export async function connexionFournisseur() {
  throw new Error('erreurs.indisponible')
}
export async function motDePasseOublie() {
  throw new Error('erreurs.indisponible')
}

// ---------- Profil ----------
export async function verifierUsername(nom, actuel = null) {
  const n = normaliserUsername(nom)
  if (actuel && n === actuel) return { ok: true, code: 'username.etats.actuel' }
  const refus = verifierRegles(n) // inutile d'interroger le serveur
  if (refus) return { ok: false, code: refus }
  try {
    return await appel('GET', '/usernames/' + encodeURIComponent(n))
  } catch (e) {
    return { ok: false, code: e.message }
  }
}

export async function definirUsername(nom) {
  return (await appel('PUT', '/profil/username', { username: normaliserUsername(nom) })).utilisateur
}

export async function passerUsername() {
  return (await appel('POST', '/profil/username/passer')).utilisateur
}

// photo : texte "data:image/…" préparé par utils/image.js, ou null pour l'enlever.
export async function modifierProfil({ photo, estPublic }) {
  let reponse
  if (photo === null) reponse = await appel('DELETE', '/profil/photo')
  else if (photo) reponse = await appel('PUT', '/profil/photo', await (await fetch(photo)).blob())
  if (estPublic !== undefined) reponse = await appel('PATCH', '/profil', { estPublic })
  return reponse.utilisateur
}

export async function changerMotDePasse(ancien, nouveau) {
  await appel('PUT', '/profil/mot-de-passe', { ancien, nouveau })
}
