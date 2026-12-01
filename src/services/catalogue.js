// =============================================================
// catalogue.js — Accès au catalogue de disques (MODE DÉMO).
//
// 🧩 Rôle : c'est le SEUL endroit qui sait d'où viennent les disques.
// Les pages appellent ces fonctions sans savoir si les données
// viennent d'un fichier JSON (aujourd'hui) ou de l'API Discogs (demain).
//
// 🔌 Pour brancher la vraie API Discogs plus tard :
// remplacer le contenu de chaque fonction par un appel à une fonction serveur
// (ex. Supabase Edge Function) qui interroge Discogs :
//   rechercherDisques → /database/search
//   getDisque         → /releases/{id}
//   getArtiste        → /artists/{id}   ; getDisquesArtiste → /artists/{id}/releases
//   getLabel          → /labels/{id}    ; getDisquesLabel   → /labels/{id}/releases
// Les noms de champs des fichiers JSON imitent déjà ceux de Discogs.
//
// Toutes les fonctions sont "async" (elles renvoient une Promise) :
// comme une vraie API, la réponse arrive un peu plus tard.
// =============================================================
import disques from '../data/demo/releases.json'
import artistes from '../data/demo/artists.json'
import labels from '../data/demo/labels.json'
import { attendre } from '../utils/stockage'
import { normaliser } from '../utils/texte'


// Tout le texte "cherchable" d'un disque, rassemblé en une seule chaîne.
function texteDuDisque(d) {
  return normaliser(
    [d.title, ...d.artists.map((a) => a.name), ...d.labels.flatMap((l) => [l.name, l.catno]), ...d.tracklist.map((t) => t.title)].join(' '),
  )
}

// Recherche : chaque mot tapé doit apparaître quelque part dans le disque.
// Une recherche vide renvoie tout le catalogue.
export async function rechercherDisques(requete = '') {
  await attendre()
  const mots = normaliser(requete).split(/\s+/).filter(Boolean)
  if (mots.length === 0) return disques
  return disques.filter((d) => {
    const texte = texteDuDisque(d)
    return mots.every((mot) => texte.includes(mot))
  })
}

// Autocomplétion : quelques suggestions mélangeant disques, artistes et labels.
export async function suggestions(requete, max = 6) {
  await attendre(120)
  const q = normaliser(requete.trim())
  if (q.length < 2) return []

  const trouves = [
    ...artistes.filter((a) => normaliser(a.name).includes(q)).map((a) => ({ type: 'artiste', id: a.id, libelle: a.name })),
    ...labels.filter((l) => normaliser(l.name).includes(q)).map((l) => ({ type: 'label', id: l.id, libelle: l.name })),
    ...disques
      .filter((d) => normaliser(d.title).includes(q) || d.artists.some((a) => normaliser(a.name).includes(q)))
      .map((d) => ({ type: 'disque', id: d.id, libelle: d.title, artiste: d.artists[0].name, annee: d.year })),
  ]
  return trouves.slice(0, max)
}

export async function getDisque(id) {
  await attendre()
  return disques.find((d) => d.id === id) ?? null
}

// Récupère plusieurs disques d'un coup (utile pour afficher une collection).
export async function getDisques(ids) {
  await attendre()
  return ids.map((id) => disques.find((d) => d.id === id)).filter(Boolean)
}

export async function getArtiste(id) {
  await attendre()
  return artistes.find((a) => a.id === id) ?? null
}

export async function getDisquesArtiste(id) {
  await attendre()
  return disques.filter((d) => d.artists.some((a) => a.id === id))
}

export async function getLabel(id) {
  await attendre()
  return labels.find((l) => l.id === id) ?? null
}

export async function getDisquesLabel(id) {
  await attendre()
  return disques.filter((d) => d.labels.some((l) => l.id === id))
}
