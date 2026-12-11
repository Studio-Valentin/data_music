// =============================================================
// tonalite.js — La tonalité d'un morceau, en notation Camelot.
//
// La "roue Camelot" numérote les tonalités de 1 à 12, avec A (mineur) ou
// B (majeur). Les DJ s'en servent pour enchaîner des morceaux qui vont bien
// ensemble : 8A se marie avec 7A, 9A et 8B.
//
// rekordbox peut écrire la tonalité de trois façons : "Am", "8A" (Camelot)
// ou "1m" (Open Key). On ramène tout à Camelot, pour pouvoir filtrer.
// =============================================================

// Position sur la roue : l'indice + 1 donne le numéro.
const MINEURES = ['Abm', 'Ebm', 'Bbm', 'Fm', 'Cm', 'Gm', 'Dm', 'Am', 'Em', 'Bm', 'F#m', 'Dbm']
const MAJEURES = ['B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E']
// Une même note a deux noms : on choisit celui des listes ci-dessus.
const SYNONYMES = { 'G#m': 'Abm', 'D#m': 'Ebm', 'A#m': 'Bbm', 'C#m': 'Dbm', Gbm: 'F#m', Cb: 'B', Gb: 'F#', 'C#': 'Db', 'G#': 'Ab', 'D#': 'Eb', 'A#': 'Bb' }

export const TONALITES = Array.from({ length: 12 }, (_, i) => [`${i + 1}A`, `${i + 1}B`]).flat()

// "Am" → "8A", "8a" → "8A", "1m" → "8A" ; null si on ne reconnaît pas.
export function versCamelot(texte) {
  const brut = (texte ?? '').trim().replace('♯', '#').replace('♭', 'b')
  const camelot = /^0?(\d{1,2})([ab])$/i.exec(brut)
  if (camelot) {
    const code = Number(camelot[1]) + camelot[2].toUpperCase()
    return TONALITES.includes(code) ? code : null
  }
  // Open Key : mêmes voisins, mais la numérotation est décalée de 7 ; m = mineur, d = majeur.
  const ouverte = /^0?(\d{1,2})([md])$/i.exec(brut)
  if (ouverte) {
    const n = Number(ouverte[1])
    if (n < 1 || n > 12) return null
    return (((n + 6) % 12) + 1) + (ouverte[2].toLowerCase() === 'm' ? 'A' : 'B')
  }
  const note = /^([a-g])([#b]?)\s*(m|min|minor|maj|major)?$/i.exec(brut)
  if (!note) return null
  const mineur = /^(m|min|minor)$/i.test(note[3] ?? '') && note[3] !== 'M'
  let nom = note[1].toUpperCase() + note[2].toLowerCase() + (mineur ? 'm' : '')
  nom = SYNONYMES[nom] ?? nom
  const rang = (mineur ? MINEURES : MAJEURES).indexOf(nom)
  return rang === -1 ? null : rang + 1 + (mineur ? 'A' : 'B')
}

// "8A" → "Am"
export function nomDeNote(camelot) {
  const numero = Number.parseInt(camelot, 10)
  return (camelot.endsWith('A') ? MINEURES : MAJEURES)[numero - 1]
}

// Ordre de la roue : 1A, 1B, 2A… (et pas 10A avant 2A)
export const ordreTonalite = (a, b) => TONALITES.indexOf(a) - TONALITES.indexOf(b)

// Teinte de la pastille d'une tonalité (roue Camelot, voir PastilleCle.jsx) :
// 8 → 0° (rouge), puis 30° par numéro en tournant sur la roue.
export const teinteCamelot = (cle) => ((((Number.parseInt(cle, 10) - 8) % 12) + 12) % 12) * 30
