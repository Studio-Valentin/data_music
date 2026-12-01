// =============================================================
// image.js — Préparer une photo de profil avant de l'enregistrer.
//
// 1. Vérifie le format (JPG, PNG, WebP) et le poids (5 Mo maximum).
// 2. Recadre l'image en CARRÉ, centré (on garde le milieu de la photo).
// 3. La réduit à 256 × 256 pixels : assez net pour un avatar,
//    et beaucoup plus léger à stocker (quelques dizaines de Ko).
//
// On utilise un <canvas> : une "feuille de dessin" du navigateur
// sur laquelle on peut dessiner une image puis l'exporter.
// =============================================================

export const FORMATS_PHOTO = ['image/jpeg', 'image/png', 'image/webp']
export const POIDS_MAX = 5 * 1024 * 1024 // 5 Mo, en octets
const COTE = 256 // taille finale en pixels

// Charge un fichier image dans un objet <img>.
function chargerImage(fichier) {
  return new Promise((resoudre, rejeter) => {
    const url = URL.createObjectURL(fichier)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url) // libère la mémoire
      resoudre(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      rejeter(new Error('profil.photo.erreurs.illisible'))
    }
    img.src = url
  })
}

// Renvoie un texte "data:image/…" prêt à être enregistré.
// Les erreurs sont des clés de traduction (affichées par la page).
export async function preparerPhoto(fichier) {
  if (!FORMATS_PHOTO.includes(fichier.type)) throw new Error('profil.photo.erreurs.format')
  if (fichier.size > POIDS_MAX) throw new Error('profil.photo.erreurs.poids')

  const img = await chargerImage(fichier)

  // Recadrage carré centré : on prend le plus petit côté.
  const cote = Math.min(img.naturalWidth, img.naturalHeight)
  const x = (img.naturalWidth - cote) / 2
  const y = (img.naturalHeight - cote) / 2

  const canvas = document.createElement('canvas')
  canvas.width = COTE
  canvas.height = COTE
  // drawImage(image, zone source x, y, largeur, hauteur, puis zone cible)
  canvas.getContext('2d').drawImage(img, x, y, cote, cote, 0, 0, COTE, COTE)

  // WebP si le navigateur sait l'exporter (plus léger), sinon JPEG.
  const webp = canvas.toDataURL('image/webp', 0.85)
  return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.85)
}
