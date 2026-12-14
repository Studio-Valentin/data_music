// =============================================================
// validation.js — Vérifie et nettoie ce que le site envoie.
// Règle d'or : ne jamais faire confiance à ce qui vient du navigateur.
// Les erreurs sont des clés de traduction du site.
// =============================================================
import { requeteInvalide } from './erreurs.js'

const SANS_CONTROLE = /\p{Cc}/gu // caractères de contrôle (retours à la ligne, etc.)

// ---------- Compte ----------
export function email(valeur) {
  const e = typeof valeur === 'string' ? valeur.trim().toLowerCase() : ''
  if (e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw requeteInvalide('auth.erreurs.emailInvalide')
  return e
}

export function nouveauMotDePasse(valeur) {
  if (typeof valeur !== 'string' || valeur.length < 8) throw requeteInvalide('auth.erreurs.motDePasseCourt')
  if (valeur.length > 200) throw requeteInvalide('auth.erreurs.motDePasseLong')
  return valeur
}

// Mot de passe saisi pour se connecter : on limite juste sa longueur.
export const motDePasseSaisi = (valeur) => (typeof valeur === 'string' && valeur.length <= 200 ? valeur : '')

const RESERVES = ['admin', 'administrateur', 'moodio', 'datamusic', 'data_music', 'support', 'aide', 'help', 'contact', 'moderateur', 'moderator', 'root', 'system', 'api', 'profil', 'compte']

// Mêmes règles que dans le site (src/services/usernames.js).
export function username(valeur) {
  const n = typeof valeur === 'string' ? valeur.trim().toLowerCase() : ''
  if (n.length < 3) throw requeteInvalide('username.etats.tropCourt')
  if (n.length > 20) throw requeteInvalide('username.etats.tropLong')
  if (!/^[a-z0-9_.]+$/.test(n)) throw requeteInvalide('username.etats.caracteres')
  if (RESERVES.includes(n)) throw requeteInvalide('username.etats.reserve')
  return n
}

// ---------- Textes et identifiants ----------
function texte(valeur, max, { vide = false } = {}) {
  if (typeof valeur !== 'string') throw requeteInvalide()
  // toWellFormed : remplace un caractère coupé en deux (MySQL le refuserait)
  const propre = valeur.toWellFormed().replace(SANS_CONTROLE, ' ').trim()
  if ((!vide && !propre) || propre.length > max) throw requeteInvalide()
  return propre
}
const facultatif = (valeur, verifier) => (valeur == null || valeur === '' ? null : verifier(valeur))

export function disqueId(valeur) {
  if (typeof valeur !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(valeur)) throw requeteInvalide()
  return valeur
}
export const morceauId = (valeur) => texte(valeur, 120)
export function videoId(valeur) {
  if (typeof valeur !== 'string' || !/^[\w-]{11}$/.test(valeur)) throw requeteInvalide('lecteur.erreurs.lienInvalide')
  return valeur
}
export function liste(valeur) {
  if (valeur !== 'collection' && valeur !== 'wantlist') throw requeteInvalide()
  return valeur
}
// 0 = retirer la note
export function note(valeur) {
  if (!Number.isInteger(valeur) || valeur < 0 || valeur > 5) throw requeteInvalide()
  return valeur || null
}
export function booleen(valeur) {
  if (typeof valeur !== 'boolean') throw requeteInvalide()
  return valeur
}
export function indice(valeur) {
  if (!Number.isInteger(valeur) || valeur < 0 || valeur > 100000) throw requeteInvalide()
  return valeur
}
export function uuid(valeur) {
  // Un identifiant mal formé ne correspond à rien : même réponse que "introuvable".
  return typeof valeur === 'string' && /^[0-9a-f-]{36}$/.test(valeur) ? valeur : null
}

// ---------- Retours (bouton « Avis ») ----------
export const MESSAGE_RETOUR_MAX = 2000
export function typeRetour(valeur) {
  if (!['idee', 'probleme', 'autre'].includes(valeur)) throw requeteInvalide()
  return valeur
}
export const messageRetour = (valeur) => {
  const propre = typeof valeur === 'string' ? valeur.toWellFormed().replace(/[^\S\n]+/g, ' ').replace(/(?!\n)\p{Cc}/gu, ' ').trim() : ''
  if (!propre) throw requeteInvalide('retour.erreurs.messageVide')
  if ([...propre].length > MESSAGE_RETOUR_MAX) throw requeteInvalide('retour.erreurs.messageLong')
  return propre
}
// Adresse de page : « /disque/123 » seulement (pas de lien extérieur, pas de recherche).
export function pageRetour(valeur) {
  if (typeof valeur !== 'string' || valeur.length > 200 || !/^\/[\w\-./@%]*$/.test(valeur)) throw requeteInvalide()
  return valeur
}
// Taille de fenêtre « 390x844 » : facultative, ignorée si elle est mal formée.
// Repère épinglé : { x: % de la largeur de la page, y: pixels depuis le haut, cible: texte }.
// Absent → null. Mal formé → refusé (c'est notre site qui l'envoie).
export function repereRetour(valeur) {
  if (valeur == null) return null
  if (typeof valeur !== 'object' || !Number.isFinite(valeur.x) || !Number.isFinite(valeur.y)) throw requeteInvalide()
  if (valeur.x < 0 || valeur.x > 100 || valeur.y < 0 || valeur.y > 100000) throw requeteInvalide()
  return {
    repere_x: Math.round(valeur.x * 100) / 100,
    repere_y: Math.round(valeur.y),
    repere_cible: valeur.cible == null || valeur.cible === '' ? null : texte(valeur.cible, 160),
  }
}
export const ecranRetour = (valeur) => (typeof valeur === 'string' && /^\d{2,5}x\d{2,5}$/.test(valeur) ? valeur : null)
export const langueRetour = (valeur) => (valeur === 'fr' || valeur === 'en' ? valeur : null)

// ---------- Playlists ----------
export function nomPlaylist(valeur) {
  const propre = typeof valeur === 'string' ? valeur.toWellFormed().replace(SANS_CONTROLE, ' ').trim().replace(/\s+/g, ' ') : ''
  if (!propre) throw requeteInvalide('playlists.erreurs.nomVide')
  if (propre.length > 60) throw requeteInvalide('playlists.erreurs.nomLong')
  return propre
}

// Description d'une playlist : 200 caractères au plus (un emoji compte pour un,
// comme dans MySQL). Vide → null (pas de description).
export const DESCRIPTION_MAX = 200
export function descriptionPlaylist(valeur) {
  if (valeur === null) return null
  if (typeof valeur !== 'string') throw requeteInvalide()
  const propre = valeur.toWellFormed().replace(SANS_CONTROLE, ' ').trim().replace(/\s+/g, ' ')
  if ([...propre].length > DESCRIPTION_MAX) throw requeteInvalide('playlists.erreurs.descriptionLongue')
  return propre || null
}

export function origine(valeur) {
  if (!['creee', 'rekordbox', 'youtube'].includes(valeur)) throw requeteInvalide()
  return valeur
}

// BPM : entre 20 et 999, arrondi à 2 décimales. null = inconnu.
export function bpm(valeur) {
  if (valeur === null) return null
  if (typeof valeur !== 'number' || !(valeur >= 20 && valeur <= 999)) throw requeteInvalide('playlist.bpm.erreurs.bpm')
  return Math.round(valeur * 100) / 100
}

// Tonalité en notation Camelot : 1A à 12B. null = inconnue.
export function tonalite(valeur) {
  if (valeur === null) return null
  if (typeof valeur !== 'string' || !/^(1[0-2]|[1-9])[AB]$/.test(valeur)) throw requeteInvalide('playlist.bpm.erreurs.tonalite')
  return valeur
}

// Ne garde que les champs connus (voir src/utils/morceaux.js).
export function morceaux(valeur, max) {
  if (!Array.isArray(valeur) || valeur.length > max) throw requeteInvalide()
  return valeur.map((m) => {
    if (!m || typeof m !== 'object') throw requeteInvalide()
    return {
      morceau_id: morceauId(m.id),
      titre: texte(m.titre, 300),
      artiste: texte(m.artiste ?? '', 300, { vide: true }),
      disque_id: facultatif(m.disqueId, disqueId),
      disque_titre: facultatif(m.disqueTitre, (v) => texte(v, 300)),
      position_disque: facultatif(m.position, (v) => texte(v, 20)),
      annee: facultatif(m.annee, (v) => {
        if (!Number.isInteger(v) || v < 1 || v > 9999) throw requeteInvalide()
        return v
      }),
      video_id: facultatif(m.videoId, videoId),
      bpm: bpm(m.bpm ?? null),
      tonalite: tonalite(m.tonalite ?? null),
      source_bpm: facultatif(m.sourceBpm, (v) => {
        if (!['rekordbox', 'utilisateur', 'getsongbpm'].includes(v)) throw requeteInvalide()
        return v
      }),
      genre: facultatif(m.genre, (v) => texte(v, 100)),
      label: facultatif(m.label, (v) => texte(v, 200)),
    }
  })
}
