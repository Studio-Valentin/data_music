// =============================================================
// enchainement.js — « Smart playlist » : un ordre où chaque morceau
// s'enchaîne bien avec le précédent, comme le ferait un DJ.
//
// Deux critères :
//   - la TONALITÉ, sur la roue Camelot (voir tonalite.js). 8A va avec 8A
//     (même tonalité), 7A et 9A (voisines), 8B (relative majeure). Un pas
//     de plus (6A, 10A, 9B, 7B) passe encore, au-delà ça « frotte » ;
//   - le TEMPO : un écart de BPM faible se rattrape avec le pitch de la
//     platine. On compte aussi le double et la moitié (70 BPM va avec 140).
//
// Chaque passage d'un morceau à un autre reçoit un « coût » : 0 = parfait,
// plus c'est haut, plus l'enchaînement est difficile. On construit l'ordre
// pas à pas : on part du premier morceau de la playlist, puis on prend à
// chaque fois, parmi ceux qui restent, celui qui coûte le moins après le
// morceau en cours (à égalité : celui qui venait le plus tôt dans l'ordre
// d'origine). Ce n'est pas toujours LE meilleur ordre possible, mais c'est
// rapide (2 000 morceaux sans souci) et toujours le même pour une playlist.
//
// Les morceaux sans BPM NI tonalité ne peuvent pas être placés : ils
// restent à la fin, dans leur ordre d'origine.
//
// Rien n'est enregistré : l'ordre d'origine (celui de l'import ou celui
// choisi à la main) reste intact, et revient dès qu'on désactive l'option.
// =============================================================

// Coût quand l'une des deux informations manque : « on ne sait pas »,
// moins bien qu'un bon enchaînement, mieux qu'un mauvais.
const INCONNU = 3

// Distance sur la roue Camelot, en "pas" : 0 = même tonalité,
// 1 = voisine (±1 ou changement A/B), 2 = deux pas, etc.
export function distanceCamelot(a, b) {
  const na = Number.parseInt(a, 10)
  const nb = Number.parseInt(b, 10)
  const ecart = Math.min(Math.abs(na - nb), 12 - Math.abs(na - nb)) // la roue boucle : 12 et 1 sont voisins
  return ecart + (a.at(-1) === b.at(-1) ? 0 : 1)
}

function coutTonalite(a, b) {
  if (!a || !b) return INCONNU
  return [0, 1, 2][distanceCamelot(a, b)] ?? 5
}

// Écart de tempo en %, en tenant compte du double et de la moitié.
export function ecartBpm(a, b) {
  return (Math.min(Math.abs(b - a), Math.abs(b * 2 - a), Math.abs(b / 2 - a)) / a) * 100
}

function coutBpm(a, b) {
  if (!a || !b) return INCONNU
  const ecart = ecartBpm(a, b)
  if (ecart <= 2) return 0
  if (ecart <= 4) return 1
  if (ecart <= 6) return 2
  if (ecart <= 8) return 3
  return 5
}

export const coutEnchainement = (avant, apres) => coutTonalite(avant.tonalite, apres.tonalite) + coutBpm(avant.bpm, apres.bpm)

// Pour l'affichage : comment se passe l'arrivée sur ce morceau ?
export function qualiteEnchainement(avant, apres) {
  if (!(avant.bpm || avant.tonalite) || !(apres.bpm || apres.tonalite)) return null
  const cout = coutEnchainement(avant, apres)
  if (cout <= 1) return 'parfait'
  if (cout <= 3) return 'bon'
  return 'difficile'
}

// Renvoie un NOUVEAU tableau, dans l'ordre « smart ». La liste reçue n'est pas modifiée.
export function ordreSmart(morceaux) {
  // On lit une seule fois le numéro et la lettre de chaque tonalité : le calcul
  // compare chaque morceau à tous les autres, il doit rester rapide sur téléphone.
  const restants = morceaux
    .filter((m) => m.bpm || m.tonalite)
    .map((m) => ({ m, bpm: m.bpm, tonalite: m.tonalite, numero: m.tonalite ? Number.parseInt(m.tonalite, 10) : 0, lettre: m.tonalite?.at(-1) }))
  const sansDonnees = morceaux.filter((m) => !(m.bpm || m.tonalite))
  if (restants.length < 3) return [...restants.map((r) => r.m), ...sansDonnees] // rien à optimiser
  const ordre = [restants.shift()] // on garde le morceau d'ouverture choisi par l'auteur
  while (restants.length) {
    const actuel = ordre.at(-1)
    let meilleur = 0
    let meilleurCout = Infinity
    for (let i = 0; i < restants.length; i++) {
      const cout = coutRapide(actuel, restants[i])
      if (cout < meilleurCout) {
        meilleur = i
        meilleurCout = cout
        if (cout === 0) break // impossible de faire mieux
      }
    }
    ordre.push(restants.splice(meilleur, 1)[0])
  }
  return [...ordre.map((r) => r.m), ...sansDonnees]
}

// Même calcul que coutEnchainement, sur les valeurs déjà lues.
function coutRapide(a, b) {
  let cle = INCONNU
  if (a.tonalite && b.tonalite) {
    const ecart = Math.abs(a.numero - b.numero)
    const pas = Math.min(ecart, 12 - ecart) + (a.lettre === b.lettre ? 0 : 1)
    cle = pas <= 2 ? pas : 5
  }
  return cle + coutBpm(a.bpm, b.bpm)
}
