// =============================================================
// bpm/tonalite.js — Ramener une tonalité en notation Camelot (1A à 12B).
// Même règle que dans le site : src/utils/tonalite.js (à garder identiques).
// =============================================================
const MINEURES = ['Abm', 'Ebm', 'Bbm', 'Fm', 'Cm', 'Gm', 'Dm', 'Am', 'Em', 'Bm', 'F#m', 'Dbm']
const MAJEURES = ['B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E']
const SYNONYMES = { 'G#m': 'Abm', 'D#m': 'Ebm', 'A#m': 'Bbm', 'C#m': 'Dbm', Gbm: 'F#m', Cb: 'B', Gb: 'F#', 'C#': 'Db', 'G#': 'Ab', 'D#': 'Eb', 'A#': 'Bb' }
const TONALITES = Array.from({ length: 12 }, (_, i) => [`${i + 1}A`, `${i + 1}B`]).flat()

// "Am" → "8A", "8a" → "8A", "1m" (Open Key) → "8A" ; null si on ne reconnaît pas.
export function versCamelot(texte) {
  const brut = String(texte ?? '').trim().replaceAll('♯', '#').replaceAll('♭', 'b')
  const camelot = /^0?(\d{1,2})([ab])$/i.exec(brut)
  if (camelot) {
    const code = Number(camelot[1]) + camelot[2].toUpperCase()
    return TONALITES.includes(code) ? code : null
  }
  const ouverte = /^0?(\d{1,2})([md])$/i.exec(brut)
  if (ouverte) {
    const n = Number(ouverte[1])
    if (n < 1 || n > 12) return null
    return ((n + 6) % 12) + 1 + (ouverte[2].toLowerCase() === 'm' ? 'A' : 'B')
  }
  const note = /^([a-g])([#b]?)\s*(m|min|minor|maj|major)?$/i.exec(brut)
  if (!note) return null
  const mineur = /^(m|min|minor)$/i.test(note[3] ?? '') && note[3] !== 'M'
  let nom = note[1].toUpperCase() + note[2].toLowerCase() + (mineur ? 'm' : '')
  nom = SYNONYMES[nom] ?? nom
  const rang = (mineur ? MINEURES : MAJEURES).indexOf(nom)
  return rang === -1 ? null : rang + 1 + (mineur ? 'A' : 'B')
}
