// =============================================================
// photos.js — Photos de profil, enregistrées dans un dossier du serveur
// (un "volume" : il est conservé d'une version du site à l'autre).
//
// Le site envoie déjà une image carrée de 256 px. Mais l'API revérifie tout :
// on peut lui envoyer n'importe quoi sans passer par le site.
// =============================================================
import { randomBytes } from 'node:crypto'
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ErreurApi } from './erreurs.js'

const COTE_MAX = 512
export const TYPES = { webp: 'image/webp', jpg: 'image/jpeg' }
export const NOM_PHOTO = /^[0-9a-f]{32}\.(webp|jpg)$/

// Taille d'une image WebP, lue dans ses premiers octets.
function tailleWebp(o) {
  if (o.length < 30 || o.toString('latin1', 0, 4) !== 'RIFF' || o.toString('latin1', 8, 12) !== 'WEBP') return null
  const genre = o.toString('latin1', 12, 16)
  if (genre === 'VP8X') return [1 + o.readUIntLE(24, 3), 1 + o.readUIntLE(27, 3)]
  if (genre === 'VP8 ' && o[23] === 0x9d && o[24] === 0x01 && o[25] === 0x2a) return [o.readUInt16LE(26) & 0x3fff, o.readUInt16LE(28) & 0x3fff]
  if (genre === 'VP8L' && o[20] === 0x2f) {
    const b = o.readUInt32LE(21)
    return [1 + (b & 0x3fff), 1 + ((b >>> 14) & 0x3fff)]
  }
  return null
}

// Un JPEG est une suite de blocs "FF xx longueur" : on cherche celui qui
// contient les dimensions.
function tailleJpeg(o) {
  if (o.length < 4 || o[0] !== 0xff || o[1] !== 0xd8) return null
  let i = 2
  while (i + 9 < o.length) {
    if (o[i] !== 0xff) return null
    const marque = o[i + 1]
    if (marque === 0xff) {
      i += 1
      continue
    }
    const dimensions = marque >= 0xc0 && marque <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marque)
    if (dimensions) return [o.readUInt16BE(i + 7), o.readUInt16BE(i + 5)]
    const longueur = o.readUInt16BE(i + 2)
    if (longueur < 2) return null
    i += 2 + longueur
  }
  return null
}

// Renvoie l'extension, ou lève une erreur si ce n'est pas une petite image.
export function reconnaitreImage(octets) {
  const webp = tailleWebp(octets)
  const jpeg = webp ? null : tailleJpeg(octets)
  const taille = webp ?? jpeg
  if (!taille) throw new ErreurApi(400, 'profil.photo.erreurs.format')
  if (taille.some((cote) => cote < 1 || cote > COTE_MAX)) throw new ErreurApi(400, 'profil.photo.erreurs.poids')
  return webp ? 'webp' : 'jpg'
}

export function creerPhotos({ dossier, poidsMax }) {
  return {
    async enregistrer(octets) {
      if (!Buffer.isBuffer(octets) || octets.length === 0) throw new ErreurApi(400, 'profil.photo.erreurs.format')
      if (octets.length > poidsMax) throw new ErreurApi(413, 'profil.photo.erreurs.poids')
      // Nom au hasard : impossible à deviner, et jamais choisi par l'utilisateur.
      const nom = `${randomBytes(16).toString('hex')}.${reconnaitreImage(octets)}`
      await mkdir(dossier, { recursive: true })
      const provisoire = join(dossier, `.${nom}.tmp`)
      await writeFile(provisoire, octets, { mode: 0o640 })
      await rename(provisoire, join(dossier, nom)) // le fichier apparaît d'un coup, complet
      return nom
    },
    async supprimer(nom) {
      if (nom && NOM_PHOTO.test(nom)) await unlink(join(dossier, nom)).catch(() => {})
    },
    async lire(nom) {
      return readFile(join(dossier, nom)).catch(() => null)
    },
  }
}
