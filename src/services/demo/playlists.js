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
//     description: null,           ← texte libre de l'auteur, 200 caractères au plus
//     estPublique: false,          ← privée par défaut
//     smart: false,                ← ordre « smart » à l'affichage (utils/enchainement.js)
//     origine: 'creee',            ← plus tard aussi 'youtube' | 'rekordbox'
//     creeLe, modifieLe,
//     morceaux: [{ …morceau (voir utils/morceaux.js), ajouteLe, ajoutePar }],
//     collaborateurs: [userId]     ← membres invités à modifier les morceaux
//   }
// « ajoutePar » et « collaborateurs » sont rangés par identifiant ; les pages
// reçoivent des usernames (voir pourAffichage), comme avec le serveur.
//
// Playlist COLLABORATIVE : l'auteur invite certains de ses abonnés ; ils
// peuvent ajouter, retirer, réordonner les morceaux et corriger les BPM.
// Le nom, la visibilité, l'option smart et la suppression restent à l'auteur.
//
// Les erreurs sont des clés de traduction (ex. 'playlists.erreurs.nomVide').
//
// La vraie version est dans api/playlists.js.
// =============================================================
import { lire, ecrire, attendre } from '../../utils/stockage'
import { morceauDepuisPiste } from '../../utils/morceaux'
import { preparerCatalogue, trouverVinyle } from '../../utils/vinyle'
import { rechercherDisques } from './catalogue'
import catalogue from '../../data/demo/releases.json'
import { lireComptes, profilPublicDe } from './comptes'
import { estSuivie, nbAbonnesPlaylist, statutAbonnement } from './social'

const CLE = 'playlists'
const NOM_MAX = 60
const DESCRIPTION_MAX = 200 // en caractères (un emoji compte pour un), comme sur le serveur
const MAX_COLLABORATEURS = 20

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

const collabore = (p, userId) => Boolean(userId) && (p.collaborateurs ?? []).includes(userId)

// Ce que voient les pages (même forme que la réponse du serveur) :
// usernames au lieu des identifiants, et nombre d'abonnés de la playlist.
export function pourAffichage(p) {
  const noms = new Map(lireComptes().map((c) => [c.id, c.username]))
  return {
    ...p,
    abonnes: nbAbonnesPlaylist(p.id),
    collaborateurs: (p.collaborateurs ?? []).filter((id) => noms.get(id)).map((id) => ({ username: noms.get(id) })),
    morceaux: p.morceaux.map((m) => ({ ...m, ajoutePar: (m.ajoutePar && noms.get(m.ajoutePar)) || null })),
  }
}

// Applique "transformation" à UNE playlist, puis enregistre.
// niveau 'proprietaire' : seul l'auteur ; 'morceaux' : l'auteur et ses collaborateurs.
function modifier(userId, playlistId, transformation, niveau = 'proprietaire') {
  const playlists = toutes()
  const index = playlists.findIndex((p) => p.id === playlistId && (p.proprietaireId === userId || (niveau === 'morceaux' && collabore(p, userId))))
  if (index === -1) throw new Error('playlists.erreurs.introuvable')
  playlists[index] = { ...transformation(playlists[index]), modifieLe: maintenant() }
  enregistrer(playlists)
  return pourAffichage(playlists[index])
}

// ---------- Lecture ----------

// Mes playlists et celles auxquelles je collabore (avec leur auteur),
// de la plus récemment modifiée à la plus ancienne.
export async function getMesPlaylists(userId) {
  await attendre(120)
  return toutes()
    .filter((p) => p.proprietaireId === userId || collabore(p, userId))
    .sort((a, b) => b.modifieLe.localeCompare(a.modifieLe))
    .map((p) =>
      p.proprietaireId === userId ? pourAffichage(p) : { ...pourAffichage(p), auteur: { username: profilPublicDe(p.proprietaireId)?.username }, collaborative: true },
    )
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
  const collaborateur = collabore(playlist, userId)
  const visible = playlist.proprietaireId === userId || collaborateur || (playlist.estPublique && (auteur?.estPublic || abonne))
  return visible ? { ...pourAffichage(playlist), auteur, suivie: estSuivie(userId, playlistId), collaborative: collaborateur } : null
}

// Playlists publiques du moment (accueil visiteur) : même règle que le
// serveur. Publique, auteur au profil public, non vide ; les plus récemment
// modifiées d'abord ; 4 morceaux pour la couverture et le total à part.
// (En démo, il n'y en a qu'une fois les membres fictifs créés.)
export async function getPlaylistsPubliques(limite = 8) {
  await attendre(120)
  return toutes()
    .filter((p) => p.estPublique && p.morceaux.length > 0)
    .map((p) => ({ p, auteur: profilPublicDe(p.proprietaireId) }))
    .filter(({ auteur }) => auteur?.estPublic && auteur.username)
    .sort((a, b) => b.p.modifieLe.localeCompare(a.p.modifieLe))
    .slice(0, limite)
    .map(({ p, auteur }) => ({
      id: p.id,
      nom: p.nom,
      description: p.description ?? null,
      origine: p.origine,
      modifieLe: p.modifieLe,
      auteur: { username: auteur.username },
      nbMorceaux: p.morceaux.length,
      morceaux: p.morceaux.slice(0, 4),
    }))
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
    morceaux: morceauxInitiaux.map((m) => ({ ...m, ajouteLe: date, ajoutePar: userId })),
    collaborateurs: [],
  }
  enregistrer([...toutes(), playlist])
  return pourAffichage(playlist)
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

export async function definirDescription(userId, playlistId, description) {
  await attendre(100)
  const propre = String(description ?? '').trim().replace(/\s+/g, ' ')
  if ([...propre].length > DESCRIPTION_MAX) throw new Error('playlists.erreurs.descriptionLongue')
  return modifier(userId, playlistId, (p) => ({ ...p, description: propre || null }))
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
    return { ...p, morceaux: [...p.morceaux, ...nouveaux.map((m) => ({ ...m, ajouteLe: maintenant(), ajoutePar: userId }))] }
  }, 'morceaux')
  return { playlist, ajoutes, doublons: morceaux.length - ajoutes }
}

export async function retirerMorceau(userId, playlistId, morceauId) {
  await attendre(80)
  return modifier(userId, playlistId, (p) => ({ ...p, morceaux: p.morceaux.filter((m) => m.id !== morceauId) }), 'morceaux')
}

// Corrige à la main le BPM et la tonalité d'un morceau.
export async function modifierBpm(userId, playlistId, morceauId, { bpm, tonalite }) {
  await attendre(80)
  if (bpm !== null && !(bpm >= 20 && bpm <= 999)) throw new Error('playlist.bpm.erreurs.bpm')
  const sourceBpm = bpm === null && tonalite === null ? null : 'utilisateur'
  return modifier(userId, playlistId, (p) => ({
    ...p,
    morceaux: p.morceaux.map((m) => (m.id === morceauId ? { ...m, bpm, tonalite, sourceBpm } : m)),
  }), 'morceaux')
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
  }, 'morceaux')
}

// ---------- Collaborateurs ----------

function membreNomme(username) {
  const nom = String(username ?? '').trim().toLowerCase().replace(/^@/, '')
  const compte = lireComptes().find((c) => c.username === nom)
  if (!compte) throw new Error('social.erreurs.introuvable')
  return compte
}

// L'auteur invite un de ses abonnés acceptés.
export async function ajouterCollaborateur(userId, playlistId, username) {
  await attendre(100)
  const invite = membreNomme(username)
  if (invite.id === userId || statutAbonnement(invite.id, userId) !== 'accepte') throw new Error('playlist.collaborateurs.erreurs.pasAbonne')
  return modifier(userId, playlistId, (p) => {
    const actuels = p.collaborateurs ?? []
    if (actuels.includes(invite.id)) return p
    if (actuels.length >= MAX_COLLABORATEURS) throw new Error('erreurs.limite')
    return { ...p, collaborateurs: [...actuels, invite.id] }
  })
}

// L'auteur retire un collaborateur, ou un collaborateur quitte la playlist.
export async function retirerCollaborateur(userId, playlistId, username) {
  await attendre(100)
  const cible = membreNomme(username)
  const playlists = toutes()
  const index = playlists.findIndex((p) => p.id === playlistId)
  const p = playlists[index]
  if (!p || !(p.proprietaireId === userId || (cible.id === userId && collabore(p, userId)))) throw new Error('playlists.erreurs.introuvable')
  if (cible.id === p.proprietaireId) throw new Error('playlist.collaborateurs.erreurs.auteur')
  playlists[index] = { ...p, collaborateurs: (p.collaborateurs ?? []).filter((id) => id !== cible.id) }
  enregistrer(playlists)
  return cible.id === userId ? null : pourAffichage(playlists[index])
}

// ---------- Compte ----------

// Suppression du compte : ses playlists disparaissent avec lui ; il quitte
// celles des autres, où les morceaux qu'il a ajoutés restent (sans auteur).
export function supprimerPlaylists(userId) {
  enregistrer(
    toutes()
      .filter((p) => p.proprietaireId !== userId)
      .map((p) => ({
        ...p,
        collaborateurs: (p.collaborateurs ?? []).filter((id) => id !== userId),
        morceaux: p.morceaux.map((m) => (m.ajoutePar === userId ? { ...m, ajoutePar: null } : m)),
      })),
  )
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
    morceaux: morceaux.map((m) => ({ ...m, ajouteLe: date, ajoutePar: userId })),
    collaborateurs: [],
  })
  enregistrer([
    ...toutes().filter((p) => p.proprietaireId !== userId),
    {
      ...exemple('pl-demo-bristol', 'Bristol sound', true, [
        morceau('massive-attack-mezzanine', 'A3'), // Teardrop
        morceau('portishead-dummy', 'B5'), // Glory Box
        morceau('massive-attack-blue-lines', 'B1'), // Unfinished Sympathy
        morceau('dj-shadow-endtroducing', 'D1'), // Midnight In A Perfect World
        morceau('portishead-dummy', 'A2'), // Sour Times (sans vidéo : pour tester « Proposer une vidéo »)
      ]),
      description: 'Le trip-hop de Bristol des années 90, pour les fins de soirée.',
    },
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
// @vinyl_lou a invité le compte de démo (demoId) sur une playlist collaborative.
export function ajouterPlaylistsMembresDemo(demoId) {
  const morceau = (disqueId, position) => {
    const disque = catalogue.find((d) => d.id === disqueId)
    return morceauDepuisPiste(disque, disque.tracklist.find((p) => p.position === position))
  }
  const date = maintenant()
  const exemple = (id, proprietaireId, nom, estPublique, morceaux, collaborateurs = []) => ({
    id,
    proprietaireId,
    nom,
    estPublique,
    origine: 'creee',
    creeLe: date,
    modifieLe: date,
    morceaux: morceaux.map((m) => ({ ...m, ajouteLe: date, ajoutePar: proprietaireId })),
    collaborateurs,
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
    // Privée, mais le compte de démo y collabore : il la voit et peut la compléter
    exemple('pl-lou-collab', 'membre-lou', 'Mix à quatre mains', false, [morceau('massive-attack-blue-lines', 'B1'), morceau('portishead-dummy', 'A2')], demoId ? [demoId] : []),
  ])
}

// ---------- « Analyser la playlist » (démo) ----------
// Sans serveur : les vinyles sont cherchés dans le catalogue de démonstration,
// et il n'y a ni BPM ni tonalité en ligne. Même forme que la réponse du serveur.
const analyses = new Map() // « utilisateur:playlist » → état

export async function lancerAnalyse(userId, playlistId) {
  await attendre(400)
  const p = toutes().find((x) => x.id === playlistId && (x.proprietaireId === userId || collabore(x, userId)))
  if (!p) throw new Error('playlists.erreurs.introuvable')
  const catalogue = preparerCatalogue(await rechercherDisques(''))
  const aTraiter = p.morceaux.filter((m) => !m.disqueId)
  const propositions = aTraiter
    .map((m) => {
      const v = trouverVinyle(m, catalogue)
      if (!v) return null
      const vinyle = {
        disqueId: v.disque.id,
        disqueTitre: v.disque.title,
        artistes: v.disque.artists.map((a) => a.name).join(', '),
        annee: v.disque.year,
        position: v.piste.position,
        pisteTitre: v.piste.title,
        niveau: v.niveau,
        label: v.disque.labels?.[0]?.name ?? null,
        genre: v.disque.genres?.[0] ?? null,
      }
      return { morceauId: m.id, titre: m.titre, artiste: m.artiste, vinyle, bpm: null }
    })
    .filter(Boolean)
  const etat = { etat: 'fini', playlistId, total: aTraiter.length, fait: aTraiter.length, restants: 0, complets: p.morceaux.length - aTraiter.length, propositions, avertissements: ['demo'] }
  analyses.set(`${userId}:${playlistId}`, etat)
  return etat
}

export async function suivreAnalyse(userId, playlistId) {
  return analyses.get(`${userId}:${playlistId}`) ?? { etat: 'aucun' }
}

export async function appliquerAnalyse(userId, playlistId, choix) {
  await attendre(150)
  const etat = analyses.get(`${userId}:${playlistId}`)
  if (!etat || etat.etat !== 'fini') throw new Error('analyse.erreurs.expiree')
  const propositions = new Map(etat.propositions.map((p) => [p.morceauId, p]))
  const acceptes = new Map(choix.filter((c) => c.vinyle && propositions.get(c.morceauId)?.vinyle).map((c) => [c.morceauId, propositions.get(c.morceauId).vinyle]))
  const bilan = { vinyles: 0, bpm: 0, doublons: 0 }
  const playlist = modifier(
    userId,
    playlistId,
    (p) => {
      const ids = new Set(p.morceaux.map((m) => m.id))
      const morceaux = p.morceaux.map((m) => {
        const v = acceptes.get(m.id)
        if (!v || m.disqueId) return m
        const id = `${v.disqueId}:${v.position}`
        if (ids.has(id)) {
          bilan.doublons += 1
          return m
        }
        ids.add(id)
        bilan.vinyles += 1
        return { ...m, id, titre: v.pisteTitre, artiste: v.artistes, disqueId: v.disqueId, disqueTitre: v.disqueTitre, position: v.position, annee: v.annee, label: m.label ?? v.label, genre: m.genre ?? v.genre }
      })
      return { ...p, morceaux }
    },
    'morceaux',
  )
  etat.etat = 'applique'
  return { playlist, bilan }
}
