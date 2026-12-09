// =============================================================
// demo/playlists.js — Playlists des utilisateurs, MODE DÉMO.
//
// Toutes les playlists sont rangées dans une seule "table" du navigateur
// (clé "playlists"), chacune avec son propriétaire. C'est déjà la forme
// d'une vraie base de données : plus tard (volet social), on pourra
// afficher les playlists publiques des autres membres.
//
// Une playlist :
//   {
//     id, proprietaireId, nom,
//     estPublique: false,          ← privée par défaut
//     smart: false,                ← ordre « smart » à l'affichage (utils/enchainement.js)
//     origine: 'creee',            ← plus tard aussi 'youtube' | 'rekordbox'
//     creeLe, modifieLe,
//     morceaux: [{ …morceau (voir utils/morceaux.js), ajouteLe }]
//   }
//
// Les erreurs sont des clés de traduction (ex. 'playlists.erreurs.nomVide').
//
// La vraie version est dans api/playlists.js.
// =============================================================
import { lire, ecrire, attendre } from '../../utils/stockage'
import { morceauDepuisPiste } from '../../utils/morceaux'
import catalogue from '../../data/demo/releases.json'
import { profilPublicDe } from './comptes'
import { estSuivie, statutAbonnement } from './social'

const CLE = 'playlists'
const NOM_MAX = 60

export function toutesLesPlaylists() {
  return toutes()
}
function toutes() {
  return lire(CLE, [])
}
function enregistrer(playlists) {
  if (!ecrire(CLE, playlists)) throw new Error('playlists.erreurs.stockage')
}
function maintenant() {
  return new Date().toISOString()
}
function nouvelId() {
  return 'pl-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
}
function verifierNom(nom) {
  const propre = nom.trim().replace(/\s+/g, ' ')
  if (!propre) throw new Error('playlists.erreurs.nomVide')
  if (propre.length > NOM_MAX) throw new Error('playlists.erreurs.nomLong')
  return propre
}

// Applique "transformation" à UNE playlist de l'utilisateur, puis enregistre.
// Seul le propriétaire peut modifier sa playlist.
function modifier(userId, playlistId, transformation) {
  const playlists = toutes()
  const index = playlists.findIndex((p) => p.id === playlistId && p.proprietaireId === userId)
  if (index === -1) throw new Error('playlists.erreurs.introuvable')
  playlists[index] = { ...transformation(playlists[index]), modifieLe: maintenant() }
  enregistrer(playlists)
  return playlists[index]
}

// ---------- Lecture ----------

// Mes playlists, de la plus récemment modifiée à la plus ancienne.
export async function getMesPlaylists(userId) {
  await attendre(120)
  return toutes()
    .filter((p) => p.proprietaireId === userId)
    .sort((a, b) => b.modifieLe.localeCompare(a.modifieLe))
}

// Une playlist, si la personne a le droit de la voir :
// - son propriétaire, toujours ;
// - n'importe qui (même sans compte) si la playlist ET le profil de son
//   propriétaire sont publics (lien partagé, lecture seule) ;
// - un abonné accepté, si la playlist est publique et le profil privé.
// Renvoie aussi "auteur" : son username et sa photo (jamais son e-mail).
export async function getPlaylist(playlistId, userId) {
  await attendre(120)
  const playlist = toutes().find((p) => p.id === playlistId)
  if (!playlist) return null
  const auteur = profilPublicDe(playlist.proprietaireId)
  const abonne = statutAbonnement(userId, playlist.proprietaireId) === 'accepte'
  const visible = playlist.proprietaireId === userId || (playlist.estPublique && (auteur?.estPublic || abonne))
  return visible ? { ...playlist, auteur, suivie: estSuivie(userId, playlistId) } : null
}

// ---------- Création, modification, suppression ----------

export async function creerPlaylist(userId, nom, morceauxInitiaux = [], origine = 'creee') {
  await attendre(120)
  const date = maintenant()
  const playlist = {
    id: nouvelId(),
    proprietaireId: userId,
    nom: verifierNom(nom),
    estPublique: false,
    origine,
    creeLe: date,
    modifieLe: date,
    morceaux: morceauxInitiaux.map((m) => ({ ...m, ajouteLe: date })),
  }
  enregistrer([...toutes(), playlist])
  return playlist
}

export async function renommerPlaylist(userId, playlistId, nom) {
  await attendre(100)
  const propre = verifierNom(nom)
  return modifier(userId, playlistId, (p) => ({ ...p, nom: propre }))
}

export async function definirVisibilite(userId, playlistId, estPublique) {
  await attendre(100)
  return modifier(userId, playlistId, (p) => ({ ...p, estPublique: Boolean(estPublique) }))
}

// Smart playlist : on enregistre seulement le choix ; l'ordre des morceaux ne bouge pas.
export async function definirSmart(userId, playlistId, smart) {
  await attendre(100)
  return modifier(userId, playlistId, (p) => ({ ...p, smart: Boolean(smart) }))
}

export async function supprimerPlaylist(userId, playlistId) {
  await attendre(100)
  enregistrer(toutes().filter((p) => !(p.id === playlistId && p.proprietaireId === userId)))
}

// ---------- Morceaux ----------

// Ajoute un ou plusieurs morceaux à la fin de la playlist.
// Un même morceau n'est jamais ajouté deux fois : les doublons sont ignorés.
// Renvoie la playlist et le nombre de morceaux réellement ajoutés.
export async function ajouterMorceaux(userId, playlistId, morceaux) {
  await attendre(100)
  let ajoutes = 0
  const playlist = modifier(userId, playlistId, (p) => {
    const nouveaux = morceaux.filter((m) => !p.morceaux.some((x) => x.id === m.id))
    ajoutes = nouveaux.length
    return { ...p, morceaux: [...p.morceaux, ...nouveaux.map((m) => ({ ...m, ajouteLe: maintenant() }))] }
  })
  return { playlist, ajoutes, doublons: morceaux.length - ajoutes }
}

export async function retirerMorceau(userId, playlistId, morceauId) {
  await attendre(80)
  return modifier(userId, playlistId, (p) => ({ ...p, morceaux: p.morceaux.filter((m) => m.id !== morceauId) }))
}

// Corrige à la main le BPM et la tonalité d'un morceau.
export async function modifierBpm(userId, playlistId, morceauId, { bpm, tonalite }) {
  await attendre(80)
  if (bpm !== null && !(bpm >= 20 && bpm <= 999)) throw new Error('playlist.bpm.erreurs.bpm')
  const sourceBpm = bpm === null && tonalite === null ? null : 'utilisateur'
  return modifier(userId, playlistId, (p) => ({
    ...p,
    morceaux: p.morceaux.map((m) => (m.id === morceauId ? { ...m, bpm, tonalite, sourceBpm } : m)),
  }))
}

// Déplace le morceau situé à "de" vers la position "vers" (indices à partir de 0).
export async function deplacerMorceau(userId, playlistId, de, vers) {
  await attendre(50)
  return modifier(userId, playlistId, (p) => {
    if (vers < 0 || vers >= p.morceaux.length || de === vers) return p
    const morceaux = [...p.morceaux]
    const [deplace] = morceaux.splice(de, 1) // on le retire…
    morceaux.splice(vers, 0, deplace) // …puis on le réinsère à sa nouvelle place
    return { ...p, morceaux }
  })
}

// ---------- Compte ----------

// Suppression du compte : ses playlists disparaissent avec lui.
export function supprimerPlaylists(userId) {
  enregistrer(toutes().filter((p) => p.proprietaireId !== userId))
}

// Playlists d'exemple du compte de démo.
// forcer = true : à la création du compte de démo.
// forcer = false : compte de démo créé par une version précédente du site,
// on n'ajoute les exemples qu'une seule fois.
export function initialiserPlaylistsDemo(userId, { forcer = false } = {}) {
  if (!forcer && lire('playlistsDemoPretes', false)) return
  const morceau = (disqueId, position) => {
    const disque = catalogue.find((d) => d.id === disqueId)
    return morceauDepuisPiste(disque, disque.tracklist.find((p) => p.position === position))
  }
  const avecTempo = (m, bpm, tonalite) => ({ ...m, bpm, tonalite, sourceBpm: 'rekordbox' })
  const date = maintenant()
  const exemple = (id, nom, estPublique, morceaux) => ({
    id,
    proprietaireId: userId,
    nom,
    estPublique,
    origine: 'creee',
    creeLe: date,
    modifieLe: date,
    morceaux: morceaux.map((m) => ({ ...m, ajouteLe: date })),
  })
  enregistrer([
    ...toutes().filter((p) => p.proprietaireId !== userId),
    exemple('pl-demo-bristol', 'Bristol sound', true, [
      morceau('massive-attack-mezzanine', 'A3'), // Teardrop
      morceau('portishead-dummy', 'B5'), // Glory Box
      morceau('massive-attack-blue-lines', 'B1'), // Unfinished Sympathy
      morceau('dj-shadow-endtroducing', 'D1'), // Midnight In A Perfect World
      morceau('portishead-dummy', 'A2'), // Sour Times (sans vidéo : pour tester « Proposer une vidéo »)
    ]),
    // Pour essayer la « Smart playlist » : une playlist importée de rekordbox,
    // avec BPM et tonalités. Valeurs d'EXEMPLE (pas des mesures), dans un
    // ordre volontairement désordonné.
    {
      ...exemple('pl-demo-warmup', 'Warm-up house (exemple rekordbox)', false, [
        avecTempo(morceau('daft-punk-homework', 'A4'), 111, '10A'), // Da Funk
        avecTempo(morceau('mr-fingers-washing-machine', 'B'), 120, '4A'), // Can You Feel It
        avecTempo(morceau('daft-punk-discovery', 'A3'), 125, '11A'), // Digital Love
        avecTempo(morceau('phuture-acid-tracks', 'A'), 121, '5A'), // Acid Tracks
        avecTempo(morceau('daft-punk-discovery', 'A1'), 123, '10B'), // One More Time
        avecTempo(morceau('daft-punk-homework', 'A3'), 126, '12A'), // Revolution 909
        avecTempo(morceau('kraftwerk-tee', 'A4'), 119, '4B'), // Trans Europa Express
        morceau('daft-punk-homework', 'B3'), // sans BPM : reste à la fin
      ]),
      origine: 'rekordbox',
    },
    exemple('pl-demo-classiques', 'Classiques du dimanche', false, [
      morceau('miles-davis-kind-of-blue', 'A1'), // So What
      morceau('marvin-gaye-whats-going-on', 'A1'), // What's Going On
      morceau('sade-diamond-life', 'A1'), // Smooth Operator
      morceau('fela-kuti-zombie', 'A'), // Zombie
    ]),
  ])
  ecrire('playlistsDemoPretes', true)
}

// Playlists des deux membres fictifs (voir demo/social.js).
export function ajouterPlaylistsMembresDemo() {
  const morceau = (disqueId, position) => {
    const disque = catalogue.find((d) => d.id === disqueId)
    return morceauDepuisPiste(disque, disque.tracklist.find((p) => p.position === position))
  }
  const date = maintenant()
  const exemple = (id, proprietaireId, nom, estPublique, morceaux) => ({
    id,
    proprietaireId,
    nom,
    estPublique,
    origine: 'creee',
    creeLe: date,
    modifieLe: date,
    morceaux: morceaux.map((m) => ({ ...m, ajouteLe: date })),
  })
  enregistrer([
    ...toutes().filter((p) => !p.proprietaireId.startsWith('membre-')),
    exemple('pl-lou-trip-hop', 'membre-lou', 'Trip-hop du soir', true, [
      morceau('massive-attack-mezzanine', 'A3'),
      morceau('portishead-dummy', 'B5'),
      morceau('dj-shadow-endtroducing', 'D1'),
    ]),
    exemple('pl-lou-house', 'membre-lou', 'House 97', true, [morceau('daft-punk-homework', 'B3')]),
    exemple('pl-max-jazz', 'membre-max', 'Jazz modal', true, [morceau('miles-davis-kind-of-blue', 'A1'), morceau('marvin-gaye-whats-going-on', 'A1')]),
    exemple('pl-max-secret', 'membre-max', 'Brouillon', false, [morceau('fela-kuti-zombie', 'A')]),
  ])
}
