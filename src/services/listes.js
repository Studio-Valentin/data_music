// =============================================================
// listes.js — Collection et wantlist de chaque utilisateur (MODE DÉMO).
//
// Pour chaque utilisateur, on garde dans le navigateur :
//   {
//     collection: [{ id: 'daft-punk-homework', note: 5, ajouteLe: '…' }, …],
//     wantlist:   [{ id: 'portishead-dummy', ajouteLe: '…' }, …]
//   }
// On ne stocke que l'identifiant du disque : ses informations
// complètes sont relues dans le catalogue au moment de l'affichage.
//
// 🔌 Avec Supabase, ces deux listes deviendraient deux tables
// (collection et wantlist) reliées à l'utilisateur connecté.
// =============================================================
import { lire, ecrire, supprimer, attendre } from '../utils/stockage'

export const LISTES = ['collection', 'wantlist']

const cle = (userId) => `listes:${userId}`
const VIDE = { collection: [], wantlist: [] }

export async function getListes(userId) {
  await attendre(100)
  return lire(cle(userId), VIDE)
}

// Toutes les fonctions suivantes renvoient les listes mises à jour,
// pour que l'interface se rafraîchisse immédiatement.
function modifier(userId, transformation) {
  const listes = lire(cle(userId), VIDE)
  const nouvelles = transformation(listes)
  ecrire(cle(userId), nouvelles)
  return nouvelles
}

export async function ajouter(userId, liste, idDisque) {
  await attendre(100)
  return modifier(userId, (l) =>
    l[liste].some((e) => e.id === idDisque)
      ? l // déjà présent : on ne crée pas de doublon
      : { ...l, [liste]: [{ id: idDisque, ajouteLe: new Date().toISOString() }, ...l[liste]] },
  )
}

export async function retirer(userId, liste, idDisque) {
  await attendre(100)
  return modifier(userId, (l) => ({ ...l, [liste]: l[liste].filter((e) => e.id !== idDisque) }))
}

// Note de 1 à 5 sur un disque de la collection (0 = retirer la note).
export async function noter(userId, idDisque, note) {
  await attendre(50)
  return modifier(userId, (l) => ({
    ...l,
    collection: l.collection.map((e) => (e.id === idDisque ? { ...e, note: note || undefined } : e)),
  }))
}

// "Je l'ai acheté !" : retire de la wantlist et ajoute à la collection.
export async function deplacerVersCollection(userId, idDisque) {
  await attendre(100)
  return modifier(userId, (l) => ({
    wantlist: l.wantlist.filter((e) => e.id !== idDisque),
    collection: l.collection.some((e) => e.id === idDisque)
      ? l.collection
      : [{ id: idDisque, ajouteLe: new Date().toISOString() }, ...l.collection],
  }))
}

export function supprimerListes(userId) {
  supprimer(cle(userId))
}

// Listes pré-remplies du compte de démo.
export function initialiserListesDemo(userId) {
  const date = new Date().toISOString()
  ecrire(cle(userId), {
    collection: [
      { id: 'daft-punk-homework', note: 5, ajouteLe: date },
      { id: 'miles-davis-kind-of-blue', note: 4, ajouteLe: date },
      { id: 'portishead-dummy', note: 5, ajouteLe: date },
      { id: 'nas-illmatic', note: 4, ajouteLe: date },
      { id: 'kraftwerk-tee', ajouteLe: date },
    ],
    wantlist: [
      { id: 'daft-punk-discovery', ajouteLe: date },
      { id: 'massive-attack-mezzanine', ajouteLe: date },
      { id: 'coltrane-a-love-supreme', ajouteLe: date },
      { id: 'fela-kuti-zombie', ajouteLe: date },
      { id: 'dj-shadow-endtroducing', ajouteLe: date },
    ],
  })
}
