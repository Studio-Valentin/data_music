// =============================================================
// motsDePasse.js — Empreintes des mots de passe (Argon2id).
//
// Un mot de passe n'est jamais enregistré : on garde une empreinte, qu'on ne
// peut pas "remonter". Argon2 est volontairement lent et gourmand en mémoire
// (19 Mio par calcul), ce qui rend très coûteux d'essayer des millions de mots.
// Le conteneur n'a que 256 Mio : on limite donc les calculs simultanés.
// =============================================================
import { hash, verify } from '@node-rs/argon2'
import { ErreurApi } from './erreurs.js'

const REGLAGES = { memoryCost: 19456, timeCost: 2, parallelism: 1 } // recommandation OWASP
const SIMULTANES = 2
const ATTENTE_MAX = 20

let enCours = 0
const file = []

async function chacunSonTour(calcul) {
  if (enCours >= SIMULTANES) {
    if (file.length >= ATTENTE_MAX) throw new ErreurApi(503, 'erreurs.surcharge')
    await new Promise((suivant) => file.push(suivant))
  } else {
    enCours += 1
  }
  try {
    return await calcul()
  } finally {
    const suivant = file.shift()
    if (suivant) suivant() // la place est transmise directement
    else enCours -= 1
  }
}

export const hacher = (motDePasse) => chacunSonTour(() => hash(motDePasse, REGLAGES))

// Si le compte n'existe pas, on compare quand même avec une fausse empreinte :
// sinon, la réponse plus rapide révélerait que l'e-mail est inconnu.
let fausseEmpreinte = null
export async function verifier(empreinte, motDePasse) {
  fausseEmpreinte ??= await hacher('aucun compte ne porte ce mot de passe')
  const juste = await chacunSonTour(() => verify(empreinte ?? fausseEmpreinte, motDePasse))
  return Boolean(empreinte) && juste
}
