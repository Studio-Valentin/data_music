// =============================================================
// usernames.js — Règles du nom d'utilisateur, vérifiées dès la saisie.
// (L'API les revérifie toujours : server/src/validation.js.)
//
// 3 à 20 caractères : lettres minuscules, chiffres, "_" et "."
// =============================================================
export const USERNAME_MIN = 3
export const USERNAME_MAX = 20
const AUTORISE = /^[a-z0-9_.]+$/
// Noms réservés : ils pourraient faire croire à un compte officiel.
const RESERVES = ['admin', 'administrateur', 'moodio', 'datamusic', 'data_music', 'support', 'aide', 'help', 'contact', 'moderateur', 'moderator', 'root', 'system', 'api', 'profil', 'compte']

// "Digger" et "digger" sont le même nom : on compare toujours en minuscules.
export function normaliserUsername(nom) {
  return nom.trim().toLowerCase()
}

// Renvoie la clé de traduction du problème, ou null si le nom est valide.
export function verifierRegles(n) {
  if (n.length < USERNAME_MIN) return 'username.etats.tropCourt'
  if (n.length > USERNAME_MAX) return 'username.etats.tropLong'
  if (!AUTORISE.test(n)) return 'username.etats.caracteres'
  if (RESERVES.includes(n)) return 'username.etats.reserve'
  return null
}
