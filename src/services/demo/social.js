// =============================================================
// demo/social.js — Le volet social, MODE DÉMO (tout dans le navigateur).
//
// Deux "tables" :
//   abonnements      [{ abonneId, suiviId, statut: 'accepte' | 'en_attente', creeLe }]
//   playlistsSuivies [{ userId, playlistId, suivieLe }]
// Les règles sont les mêmes que celles du serveur (server/src/regles/visibilite.js).
//
// Pour que la démo ait de la vie, deux membres fictifs sont créés : @vinyl_lou
// (profil public) et @crate_max (profil privé). On ne peut pas se connecter avec.
// En démo, une demande envoyée à @crate_max reste donc en attente.
// =============================================================
import { lire, ecrire, attendre } from '../../utils/stockage'
import { normaliser } from '../../utils/texte'
import { CLE_COMPTES, lireComptes } from './comptes'
import { ajouterPlaylistsMembresDemo, pourAffichage, toutesLesPlaylists } from './playlists'

const CLE_ABONNEMENTS = 'abonnements'
const CLE_SUIVIES = 'playlistsSuivies'
const MAX = 8 // résultats de recherche

const abonnements = () => lire(CLE_ABONNEMENTS, [])
const suivies = () => lire(CLE_SUIVIES, [])
const moi = () => lire('session', null)
const maintenant = () => new Date().toISOString()

// ---------- Règles (identiques à celles du serveur) ----------

// 'accepte', 'en_attente' ou null
export function statutAbonnement(abonneId, suiviId) {
  if (!abonneId || abonneId === suiviId) return null
  return abonnements().find((a) => a.abonneId === abonneId && a.suiviId === suiviId)?.statut ?? null
}

// Le contenu d'un profil se voit si c'est le mien, s'il est public, ou si je suis un abonné accepté.
export const peutVoirProfil = (compte, lecteurId) => compte.id === lecteurId || Boolean(compte.estPublic) || statutAbonnement(lecteurId, compte.id) === 'accepte'

export const estSuivie = (userId, playlistId) => Boolean(userId) && suivies().some((s) => s.userId === userId && s.playlistId === playlistId)

// Nombre de membres qui suivent une playlist (son compteur d'abonnés)
export const nbAbonnesPlaylist = (playlistId) => suivies().filter((s) => s.playlistId === playlistId).length

function trouver(username) {
  const nom = normaliser((username ?? '').trim()).replace(/^@/, '')
  const compte = lireComptes().find((c) => c.username === nom)
  if (!compte) throw new Error('social.erreurs.introuvable')
  return compte
}

function connecte() {
  const id = moi()
  if (!id) throw new Error('erreurs.session')
  return id
}

// Ce qu'on montre d'un membre (jamais l'e-mail ; la photo si le profil est visible)
function versMembre(compte, lecteurId) {
  return {
    username: compte.username,
    estPublic: Boolean(compte.estPublic),
    photo: peutVoirProfil(compte, lecteurId) ? (compte.photo ?? null) : null,
    relation: compte.id === lecteurId ? 'moi' : statutAbonnement(lecteurId, compte.id),
  }
}

function construireProfil(compte, lecteurId) {
  const visible = peutVoirProfil(compte, lecteurId)
  const compter = (cle) => abonnements().filter((a) => a[cle] === compte.id && a.statut === 'accepte').length
  const profil = { ...versMembre(compte, lecteurId), abonnes: compter('suiviId'), abonnements: compter('abonneId'), contenuVisible: visible }
  if (!visible) return profil
  return {
    ...profil,
    playlists: toutesLesPlaylists()
      .filter((p) => p.proprietaireId === compte.id && p.estPublique)
      .sort((a, b) => b.modifieLe.localeCompare(a.modifieLe))
      .map(pourAffichage),
    listes: lire(`listes:${compte.id}`, { collection: [], wantlist: [] }),
  }
}

// ---------- Recherche et profil ----------

export async function chercherMembres(q) {
  await attendre(120)
  const lecteurId = moi()
  const n = normaliser(q.trim()).replace(/^@/, '')
  if (n.length < 2) return []
  return lireComptes()
    .filter((c) => c.username && c.id !== lecteurId && c.username.includes(n))
    .sort((a, b) => Number(b.username.startsWith(n)) - Number(a.username.startsWith(n)) || a.username.localeCompare(b.username))
    .slice(0, MAX)
    .map((c) => versMembre(c, lecteurId))
}

export async function getProfilPublic(username) {
  await attendre(150)
  try {
    return construireProfil(trouver(username), moi())
  } catch {
    return null
  }
}

// ---------- Abonnements ----------

export async function sAbonner(username) {
  await attendre(120)
  const lecteurId = connecte()
  const compte = trouver(username)
  if (compte.id === lecteurId) throw new Error('social.erreurs.soiMeme')
  if (!statutAbonnement(lecteurId, compte.id)) {
    const statut = compte.estPublic ? 'accepte' : 'en_attente'
    ecrire(CLE_ABONNEMENTS, [...abonnements(), { abonneId: lecteurId, suiviId: compte.id, statut, creeLe: maintenant() }])
  }
  return construireProfil(compte, lecteurId)
}

export async function seDesabonner(username) {
  await attendre(120)
  const lecteurId = connecte()
  const compte = trouver(username)
  ecrire(CLE_ABONNEMENTS, abonnements().filter((a) => !(a.abonneId === lecteurId && a.suiviId === compte.id)))
  return construireProfil(compte, lecteurId)
}

function lister(username, cote, autre) {
  const lecteurId = moi()
  const compte = trouver(username)
  if (!peutVoirProfil(compte, lecteurId)) throw new Error('social.erreurs.prive')
  const comptes = lireComptes()
  return abonnements()
    .filter((a) => a[cote] === compte.id && a.statut === 'accepte')
    .map((a) => comptes.find((c) => c.id === a[autre]))
    .filter((c) => c?.username)
    .sort((a, b) => a.username.localeCompare(b.username))
    .map((c) => versMembre(c, lecteurId))
}

export async function getAbonnes(username) {
  await attendre(120)
  return lister(username, 'suiviId', 'abonneId')
}

export async function getAbonnements(username) {
  await attendre(120)
  return lister(username, 'abonneId', 'suiviId')
}

// ---------- Demandes reçues (profil privé) ----------

function lireDemandes(lecteurId) {
  const comptes = lireComptes()
  return abonnements()
    .filter((a) => a.suiviId === lecteurId && a.statut === 'en_attente')
    .map((a) => comptes.find((c) => c.id === a.abonneId))
    .filter((c) => c?.username)
    .map((c) => versMembre(c, lecteurId))
}

export async function getDemandes() {
  await attendre(120)
  return lireDemandes(connecte())
}

export async function accepterDemande(username) {
  await attendre(120)
  const lecteurId = connecte()
  const compte = trouver(username)
  const liste = abonnements()
  const demande = liste.find((a) => a.abonneId === compte.id && a.suiviId === lecteurId && a.statut === 'en_attente')
  if (!demande) throw new Error('social.erreurs.demande')
  demande.statut = 'accepte'
  ecrire(CLE_ABONNEMENTS, liste)
  return lireDemandes(lecteurId)
}

export async function refuserDemande(username) {
  await attendre(120)
  const lecteurId = connecte()
  const compte = trouver(username)
  ecrire(CLE_ABONNEMENTS, abonnements().filter((a) => !(a.abonneId === compte.id && a.suiviId === lecteurId && a.statut === 'en_attente')))
  return lireDemandes(lecteurId)
}

export async function retirerAbonne(username) {
  await attendre(120)
  const lecteurId = connecte()
  const compte = trouver(username)
  ecrire(CLE_ABONNEMENTS, abonnements().filter((a) => !(a.abonneId === compte.id && a.suiviId === lecteurId)))
}

// ---------- Playlists suivies ----------

export async function getPlaylistsSuivies() {
  await attendre(120)
  const lecteurId = connecte()
  const playlists = toutesLesPlaylists()
  const comptes = lireComptes()
  return suivies()
    .filter((s) => s.userId === lecteurId)
    .sort((a, b) => b.suivieLe.localeCompare(a.suivieLe))
    .map((s) => {
      const p = playlists.find((x) => x.id === s.playlistId)
      const auteur = p && comptes.find((c) => c.id === p.proprietaireId)
      if (!p || !auteur) return null // supprimée : elle disparaît
      const disponible = p.estPublique && peutVoirProfil(auteur, lecteurId)
      return disponible ? { ...pourAffichage(p), auteur: { username: auteur.username }, disponible } : { id: p.id, auteur: { username: auteur.username }, disponible }
    })
    .filter(Boolean)
}

export async function suivrePlaylist(playlistId) {
  await attendre(100)
  const lecteurId = connecte()
  const p = toutesLesPlaylists().find((x) => x.id === playlistId)
  const auteur = p && lireComptes().find((c) => c.id === p.proprietaireId)
  if (p?.proprietaireId === lecteurId) throw new Error('social.erreurs.soiMeme')
  if (!p || !auteur || !p.estPublique || !peutVoirProfil(auteur, lecteurId)) throw new Error('playlists.erreurs.introuvable')
  if (!estSuivie(lecteurId, playlistId)) ecrire(CLE_SUIVIES, [...suivies(), { userId: lecteurId, playlistId, suivieLe: maintenant() }])
  return { suivie: true }
}

export async function nePlusSuivrePlaylist(playlistId) {
  await attendre(100)
  const lecteurId = connecte()
  ecrire(CLE_SUIVIES, suivies().filter((s) => !(s.userId === lecteurId && s.playlistId === playlistId)))
  return { suivie: false }
}

// ---------- Appelés par demo/auth.js ----------

// Profil devenu public : les demandes en attente sont acceptées.
export function accepterDemandesEnAttente(userId) {
  ecrire(CLE_ABONNEMENTS, abonnements().map((a) => (a.suiviId === userId && a.statut === 'en_attente' ? { ...a, statut: 'accepte' } : a)))
}

// Suppression du compte : ses abonnements, ses abonnés et ses suivis disparaissent.
export function supprimerSocial(userId) {
  ecrire(CLE_ABONNEMENTS, abonnements().filter((a) => a.abonneId !== userId && a.suiviId !== userId))
  const restantes = new Set(toutesLesPlaylists().map((p) => p.id))
  ecrire(CLE_SUIVIES, suivies().filter((s) => s.userId !== userId && restantes.has(s.playlistId)))
}

// Les deux membres fictifs de la démo, créés une seule fois.
export function initialiserSocialDemo(demoId) {
  if (lire('socialDemoPret', false)) return
  const date = maintenant()
  const membre = (id, username, estPublic) => ({ id, email: `${username}@exemple.invalid`, fournisseur: 'email', creeLe: date, empreinte: null, username, estPublic, photo: null })
  const comptes = lireComptes().filter((c) => !c.id.startsWith('membre-'))
  ecrire(CLE_COMPTES, [...comptes, membre('membre-lou', 'vinyl_lou', true), membre('membre-max', 'crate_max', false)])
  ajouterPlaylistsMembresDemo(demoId)
  ecrire('listes:membre-lou', {
    collection: ['daft-punk-homework', 'portishead-dummy', 'massive-attack-mezzanine', 'dj-shadow-endtroducing'].map((id) => ({ id, ajouteLe: date })),
    wantlist: ['fela-kuti-zombie', 'sade-diamond-life'].map((id) => ({ id, ajouteLe: date })),
  })
  ecrire('listes:membre-max', { collection: [{ id: 'miles-davis-kind-of-blue', ajouteLe: date }], wantlist: [] })
  // @vinyl_lou est abonnée au compte de démo
  ecrire(CLE_ABONNEMENTS, [...abonnements().filter((a) => !a.abonneId.startsWith('membre-')), { abonneId: 'membre-lou', suiviId: demoId, statut: 'accepte', creeLe: date }])
  ecrire('socialDemoPret', true)
}
