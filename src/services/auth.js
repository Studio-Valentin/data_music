// =============================================================
// auth.js — Comptes utilisateurs (MODE DÉMO).
//
// ⚠️ Simulation : les comptes sont enregistrés dans le navigateur
// (localStorage). Ce n'est PAS sécurisé et ne doit jamais servir en
// production. Le but est de faire fonctionner l'interface de bout en bout.
//
// 🔌 Pour passer à un vrai service (recommandé : Supabase Auth) :
//   inscription          → supabase.auth.signUp({ email, password })
//   connexion            → supabase.auth.signInWithPassword(...)
//   connexionFournisseur → supabase.auth.signInWithOAuth({ provider: 'google' })
//   motDePasseOublie     → supabase.auth.resetPasswordForEmail(email)
//   changerMotDePasse    → supabase.auth.updateUser({ password })
//   username, photo, visibilité → table "profils" + Supabase Storage (photos),
//     avec une contrainte d'unicité sur le username (insensible à la casse)
//   deconnexion          → supabase.auth.signOut()
// Les pages n'auront pas à changer : elles n'utilisent que ces fonctions.
// =============================================================
import { lire, ecrire, supprimer, attendre } from '../utils/stockage'
import { initialiserListesDemo, supprimerListes } from './listes'
import { initialiserPlaylistsDemo, supprimerPlaylists } from './playlists'

const CLE_COMPTES = 'comptes'
const CLE_SESSION = 'session'

// Compte de démonstration, créé automatiquement au premier lancement.
export const COMPTE_DEMO = { email: 'demo@datamusic.fr', motDePasse: 'demo1234', username: 'digger_demo' }

// ---------- Règles du nom d'utilisateur (username) ----------
// 3 à 20 caractères : lettres minuscules, chiffres, "_" et "."
export const USERNAME_MIN = 3
export const USERNAME_MAX = 20
const USERNAME_AUTORISE = /^[a-z0-9_.]+$/
// Noms réservés : ils pourraient faire croire à un compte officiel.
const USERNAMES_RESERVES = ['admin', 'administrateur', 'moodio', 'datamusic', 'data_music', 'support', 'aide', 'help', 'contact', 'moderateur', 'moderator', 'root', 'system', 'api', 'profil', 'compte']
// Préfixe des noms génériques attribués quand on passe l'étape : username01, username02…
const PREFIXE_GENERIQUE = 'username'

// Profil d'un nouveau compte :
// - username vide → l'étape "Choisis ton username" s'affichera ;
// - privé par défaut (protection des données dès la conception, RGPD).
const PROFIL_INITIAL = { username: null, estPublic: false, photo: null }

// "Hacher" un mot de passe = le transformer en une empreinte illisible.
// On ne garde jamais le mot de passe lui-même, même en démo.
//
// ⚠️ Piège : l'outil de hachage du navigateur (crypto.subtle) n'existe que
// dans un "contexte sécurisé" : en HTTPS, ou sur http://localhost.
// Quand on teste sur téléphone via l'adresse "Network" (http://192.168…),
// il est ABSENT. On utilise alors une empreinte simple de secours
// (suffisante pour une démo, mais pas pour un vrai site).
async function hacher(texte) {
  if (window.crypto?.subtle) {
    const octets = new TextEncoder().encode(texte)
    const empreinte = await crypto.subtle.digest('SHA-256', octets)
    return [...new Uint8Array(empreinte)].map((o) => o.toString(16).padStart(2, '0')).join('')
  }
  // Empreinte de secours (algorithme FNV-1a), préfixée pour la reconnaître.
  let h = 0x811c9dc5
  for (const caractere of texte) {
    h ^= caractere.codePointAt(0)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return 'simple:' + h.toString(16)
}

// Identifiant unique d'un compte. crypto.randomUUID a la même limite
// que crypto.subtle (contexte sécurisé uniquement) : on prévoit un secours.
function nouvelId() {
  if (window.crypto?.randomUUID) return crypto.randomUUID()
  return Date.now().toString(36) + Math.random().toString(36).slice(2)
}

function lireComptes() {
  return lire(CLE_COMPTES, [])
}

// "Digger" et "digger" sont le même nom : on compare toujours en minuscules.
export function normaliserUsername(nom) {
  return nom.trim().toLowerCase()
}

// Vérifie un username. Renvoie { ok, code } où "code" est une clé de traduction.
// "actuel" = le username actuel de l'utilisateur (le garder n'est pas une erreur).
export async function verifierUsername(nom, actuel = null) {
  await attendre(150)
  const n = normaliserUsername(nom)
  if (n.length < USERNAME_MIN) return { ok: false, code: 'username.etats.tropCourt' }
  if (n.length > USERNAME_MAX) return { ok: false, code: 'username.etats.tropLong' }
  if (!USERNAME_AUTORISE.test(n)) return { ok: false, code: 'username.etats.caracteres' }
  if (actuel && n === actuel) return { ok: true, code: 'username.etats.actuel' }
  if (USERNAMES_RESERVES.includes(n)) return { ok: false, code: 'username.etats.reserve' }
  if (lireComptes().some((c) => c.username === n)) return { ok: false, code: 'username.etats.pris' }
  return { ok: true, code: 'username.etats.disponible' }
}

// Prochain nom générique libre : username01, username02… (2 chiffres minimum).
function prochainUsernameGenerique(comptes) {
  const motif = new RegExp(`^${PREFIXE_GENERIQUE}(\\d+)$`)
  const numeros = comptes.map((c) => motif.exec(c.username ?? '')?.[1]).filter(Boolean).map(Number)
  const suivant = Math.max(0, ...numeros) + 1
  return PREFIXE_GENERIQUE + String(suivant).padStart(2, '0')
}

// Modifie le compte connecté avec "changements", puis l'enregistre.
function modifierCompteCourant(changements) {
  const idSession = lire(CLE_SESSION, null)
  const comptes = lireComptes()
  const compte = comptes.find((c) => c.id === idSession)
  if (!compte) throw new Error('auth.erreurs.inconnue')
  Object.assign(compte, changements)
  if (!ecrire(CLE_COMPTES, comptes)) throw new Error('auth.erreurs.stockagePlein')
  return profilPublic(compte)
}

// Choisit (ou change) le username. On revérifie toujours ici : c'est le
// "serveur" qui tranche, la vérification en direct n'est qu'un confort.
export async function definirUsername(nom) {
  const actuel = utilisateurCourant()?.username ?? null
  const verif = await verifierUsername(nom, actuel)
  if (!verif.ok) throw new Error(verif.code)
  return modifierCompteCourant({ username: normaliserUsername(nom) })
}

// Bouton "Passer cette étape" : un nom générique est attribué.
export async function passerUsername() {
  await attendre()
  return modifierCompteCourant({ username: prochainUsernameGenerique(lireComptes()) })
}

// Photo de profil (texte "data:image/…" déjà redimensionné) et visibilité.
// photo: null = supprimer la photo.
export async function modifierProfil(changements) {
  await attendre()
  const autorises = {}
  if ('photo' in changements) autorises.photo = changements.photo
  if ('estPublic' in changements) autorises.estPublic = Boolean(changements.estPublic)
  return modifierCompteCourant(autorises)
}

// Version "publique" d'un compte : sans l'empreinte du mot de passe.
function profilPublic(compte) {
  const { empreinte: _empreinte, ...reste } = compte
  return reste
}

// Crée le compte de démo s'il n'existe pas encore.
// On garde la "promesse" en mémoire : la connexion attendra qu'elle soit
// terminée, pour ne jamais chercher le compte de démo avant sa création.
let demoPrete = null
export function initialiserDemo() {
  demoPrete ??= (async () => {
    const comptes = lireComptes()
    const existant = comptes.find((c) => c.email === COMPTE_DEMO.email)
    if (existant) {
      // Compte de démo créé par une version précédente du site : on le complète.
      if (!existant.username) {
        Object.assign(existant, { username: COMPTE_DEMO.username, estPublic: true, photo: null })
        ecrire(CLE_COMPTES, comptes)
      }
      initialiserPlaylistsDemo(existant.id) // ajoutées une seule fois
      return
    }
    const compte = {
      id: 'demo',
      email: COMPTE_DEMO.email,
      fournisseur: 'email',
      creeLe: new Date().toISOString(),
      empreinte: await hacher(COMPTE_DEMO.motDePasse),
      username: COMPTE_DEMO.username,
      estPublic: true,
      photo: null,
    }
    ecrire(CLE_COMPTES, [...comptes, compte])
    initialiserListesDemo(compte.id)
    initialiserPlaylistsDemo(compte.id, { forcer: true })
  })()
  return demoPrete
}

// Ce que tout le monde peut savoir d'un membre : username, photo, visibilité.
// (Jamais l'e-mail.) Renvoie null si le compte n'existe pas.
export function profilPublicDe(userId) {
  const compte = lireComptes().find((c) => c.id === userId)
  if (!compte) return null
  return { id: compte.id, username: compte.username, photo: compte.photo ?? null, estPublic: Boolean(compte.estPublic) }
}

export function utilisateurCourant() {
  const idSession = lire(CLE_SESSION, null)
  const compte = lireComptes().find((c) => c.id === idSession)
  return compte ? profilPublic(compte) : null
}

// Les erreurs sont des "codes" (ex. 'auth.erreurs.emailPris') :
// la page les traduit ensuite dans la langue choisie.
export async function inscription(email, motDePasse) {
  await attendre()
  email = email.trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('auth.erreurs.emailInvalide')
  if (motDePasse.length < 8) throw new Error('auth.erreurs.motDePasseCourt')
  const comptes = lireComptes()
  if (comptes.some((c) => c.email === email)) throw new Error('auth.erreurs.emailPris')

  const compte = {
    id: nouvelId(),
    email,
    fournisseur: 'email',
    creeLe: new Date().toISOString(),
    empreinte: await hacher(motDePasse),
    ...PROFIL_INITIAL,
  }
  ecrire(CLE_COMPTES, [...comptes, compte])
  ecrire(CLE_SESSION, compte.id)
  return profilPublic(compte)
}

export async function connexion(email, motDePasse) {
  await initialiserDemo() // s'assure que le compte de démo existe déjà
  await attendre()
  email = email.trim().toLowerCase()
  const compte = lireComptes().find((c) => c.email === email)
  // Message volontairement vague : on ne révèle pas si l'email existe.
  if (!compte || !compte.empreinte || compte.empreinte !== (await hacher(motDePasse))) {
    throw new Error('auth.erreurs.identifiants')
  }
  ecrire(CLE_SESSION, compte.id)
  return profilPublic(compte)
}

// Change le mot de passe du compte connecté (comptes e-mail uniquement :
// un compte Google / Apple / Microsoft n'a pas de mot de passe ici).
export async function changerMotDePasse(ancien, nouveau) {
  await attendre()
  const idSession = lire(CLE_SESSION, null)
  const comptes = lireComptes()
  const compte = comptes.find((c) => c.id === idSession)
  if (!compte || !compte.empreinte) throw new Error('auth.erreurs.inconnue')
  if (compte.empreinte !== (await hacher(ancien))) throw new Error('auth.erreurs.ancienIncorrect')
  if (nouveau.length < 8) throw new Error('auth.erreurs.motDePasseCourt')
  compte.empreinte = await hacher(nouveau)
  ecrire(CLE_COMPTES, comptes)
}

// Simule "Continuer avec Google / Apple / Microsoft".
// En vrai, l'utilisateur serait redirigé vers le site du fournisseur.
export async function connexionFournisseur(fournisseur) {
  await attendre(500)
  const email = `utilisateur.${fournisseur}@exemple.com`
  const comptes = lireComptes()
  let compte = comptes.find((c) => c.email === email)
  if (!compte) {
    compte = { id: nouvelId(), email, fournisseur, creeLe: new Date().toISOString(), ...PROFIL_INITIAL }
    ecrire(CLE_COMPTES, [...comptes, compte])
  }
  ecrire(CLE_SESSION, compte.id)
  return profilPublic(compte)
}

// Simulé : en vrai, un email avec un lien de réinitialisation serait envoyé.
export async function motDePasseOublie(email) {
  await attendre()
  if (!email.trim()) throw new Error('auth.erreurs.emailInvalide')
  return true
}

export async function deconnexion() {
  await attendre(100)
  supprimer(CLE_SESSION)
}

// Supprime le compte ET ses listes (droit à l'effacement, RGPD).
export async function supprimerCompte() {
  await attendre()
  const idSession = lire(CLE_SESSION, null)
  ecrire(CLE_COMPTES, lireComptes().filter((c) => c.id !== idSession))
  supprimerListes(idSession)
  supprimerPlaylists(idSession)
  supprimer(CLE_SESSION)
}
