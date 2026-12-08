// =============================================================
// rekordbox.js — Lire un export rekordbox (fichier XML).
//
// Le fichier est lu DANS LE NAVIGATEUR : il n'est jamais envoyé au serveur.
// On n'en garde que les informations musicales ; les chemins des fichiers de
// l'ordinateur ("Location") sont des données personnelles : ils ne servent
// qu'à retrouver un morceau pendant la lecture, puis sont oubliés.
//
// Structure du fichier :
//   <COLLECTION> <TRACK TrackID Name Artist Album Genre Label Year AverageBpm Tonality …/>
//   <PLAYLISTS>  <NODE Type="0" = dossier> <NODE Type="1" = playlist> <TRACK Key="…"/>
//   KeyType="0" : Key est un TrackID ; KeyType="1" : Key est un chemin.
//
// Les erreurs sont des clés de traduction.
// =============================================================
import { normaliser } from './texte'
import { versCamelot } from './tonalite'

export const POIDS_MAX = 100 * 1024 * 1024 // 100 Mo
export const MORCEAUX_MAX = 2000 // par playlist (limite du serveur)

const couper = (texte, max) => (texte ?? '').replace(/\p{Cc}/gu, ' ').trim().slice(0, max).toWellFormed().replace(/\uFFFD$/, '').trim()

// Identifiant court et stable d'un morceau (même artiste + même titre = même
// identifiant) : réimporter ne crée pas de doublon. Ce n'est pas un secret.
function empreinte(texte) {
  let a = 0x811c9dc5
  let b = 0x1000193
  for (const c of texte) {
    a = Math.imul(a ^ c.codePointAt(0), 0x01000193) >>> 0
    b = Math.imul(b ^ c.codePointAt(0), 0x85ebca6b) >>> 0
  }
  return a.toString(36) + b.toString(36)
}

function lireMorceau(element) {
  const lire = (nom) => element.getAttribute(nom) ?? ''
  const titre = couper(lire('Name'), 300)
  if (!titre) return null
  const artiste = couper(lire('Artist'), 300)
  const annee = Number.parseInt(lire('Year'), 10)
  const bpm = Math.round(Number.parseFloat(lire('AverageBpm')) * 100) / 100
  const bpmValable = bpm >= 20 && bpm <= 999
  const tonalite = versCamelot(lire('Tonality'))
  return {
    id: 'rb:' + empreinte(normaliser(`${artiste}|${titre}`)),
    titre,
    artiste,
    disqueId: null,
    disqueTitre: couper(lire('Album'), 300) || null,
    position: null,
    annee: annee >= 1 && annee <= 9999 ? annee : null,
    videoId: null,
    bpm: bpmValable ? bpm : null,
    tonalite,
    sourceBpm: bpmValable || tonalite ? 'rekordbox' : null,
    genre: couper(lire('Genre'), 100) || null,
    label: couper(lire('Label'), 200) || null,
  }
}

// Renvoie { arbre, sansMorceaux } :
//   arbre        : [{ type: 'dossier', nom, enfants } | { type: 'playlist', id, nom, morceaux, ignores }]
//   sansMorceaux : playlists écartées parce qu'AUCUN de leurs morceaux n'est dans la
//                  collection du fichier (export incomplet, morceaux de streaming…)
export function lireRekordbox(texte) {
  // Un export rekordbox n'a pas de DOCTYPE : c'est une technique connue pour
  // faire exploser la mémoire d'un lecteur XML.
  if (/<!(DOCTYPE|ENTITY)/i.test(texte)) throw new Error('importer.erreurs.format')
  const xml = new DOMParser().parseFromString(texte, 'application/xml')
  const racine = xml.documentElement
  if (xml.querySelector('parsererror') || racine?.nodeName !== 'DJ_PLAYLISTS') throw new Error('importer.erreurs.format')

  const parId = new Map()
  const parChemin = new Map()
  for (const element of racine.querySelectorAll(':scope > COLLECTION > TRACK')) {
    const morceau = lireMorceau(element)
    if (!morceau) continue
    parId.set(element.getAttribute('TrackID'), morceau)
    parChemin.set(element.getAttribute('Location'), morceau)
  }

  let numero = 0
  let sansMorceaux = 0
  function lireNoeud(noeud) {
    const nom = couper(noeud.getAttribute('Name'), 200)
    if (noeud.getAttribute('Type') === '0') {
      const enfants = [...noeud.children].filter((e) => e.nodeName === 'NODE').map(lireNoeud).filter(Boolean)
      return enfants.length ? { type: 'dossier', nom, enfants } : null
    }
    const source = noeud.getAttribute('KeyType') === '1' ? parChemin : parId
    const morceaux = new Map() // un même morceau n'est gardé qu'une fois
    let ignores = 0
    for (const piste of noeud.children) {
      if (piste.nodeName !== 'TRACK') continue
      const morceau = source.get(piste.getAttribute('Key'))
      if (!morceau || morceaux.has(morceau.id) || morceaux.size >= MORCEAUX_MAX) ignores += 1
      else morceaux.set(morceau.id, morceau)
    }
    if (morceaux.size === 0) {
      if (ignores > 0) sansMorceaux += 1
      return null
    }
    return { type: 'playlist', id: `p${numero++}`, nom: nom.slice(0, 60).trim() || 'rekordbox', morceaux: [...morceaux.values()], ignores }
  }

  const racines = [...racine.querySelectorAll(':scope > PLAYLISTS > NODE')]
  // Le premier dossier s'appelle toujours "ROOT" : on montre directement son contenu.
  const arbre = racines.flatMap((r) => {
    const noeud = lireNoeud(r)
    if (!noeud) return []
    return noeud.type === 'dossier' ? noeud.enfants : [noeud]
  })
  if (arbre.length === 0) throw new Error(sansMorceaux > 0 ? 'importer.erreurs.collectionAbsente' : 'importer.erreurs.vide')
  return { arbre, sansMorceaux }
}

export async function lireFichierRekordbox(fichier) {
  if (fichier.size > POIDS_MAX) throw new Error('importer.erreurs.poids')
  let texte
  try {
    texte = await fichier.text()
  } catch {
    throw new Error('importer.erreurs.lecture')
  }
  return lireRekordbox(texte)
}

// Toutes les playlists de l'arborescence, à plat.
export const playlistsDe = (arbre) => arbre.flatMap((n) => (n.type === 'playlist' ? [n] : playlistsDe(n.enfants)))
