// =============================================================
// icones.mjs — Fabrique les icônes du site à partir de l'astérisque
// du logo (kit B3 : astérisque blanc sur carré noir #111).
//
// Lancement : npm run icones   (à relancer seulement si le logo change)
//
// Produit, dans public/ :
//   favicon.svg                 onglet du navigateur (vectoriel, net partout)
//   apple-touch-icon.png        180 px, écran d'accueil de l'iPhone
//   icones/icone-192.png        manifeste PWA (Android, ordinateur)
//   icones/icone-512.png        manifeste PWA, grande taille
//   icones/icone-masquable-512.png  version « maskable » : Android la
//                               découpe en rond, en goutte… L'astérisque
//                               reste dans la zone sûre (cercle central
//                               de 80 %), le fond noir va jusqu'aux bords.
//
// Les PNG sont « photographiés » par Chrome sans interface (headless) :
// aucune dépendance npm à installer. Le chemin de Chrome se règle avec
// la variable CHROME si besoin. Les fichiers produits sont versionnés :
// le déploiement n'a pas besoin de Chrome.
// =============================================================
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const racine = new URL('..', import.meta.url).pathname
const publicDir = join(racine, 'public')
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

// On reprend le tracé de l'astérisque dans Logo.jsx : une seule source.
const logo = readFileSync(join(racine, 'src/components/Logo.jsx'), 'utf8')
const ASTERISQUE = logo.match(/const ASTERISQUE = '([^']+)'/)[1]

const NOIR = '#111111'
const BLANC = '#ffffff'

// Une icône carrée de `taille` px.
//   arrondi : rayon des coins, en part de la taille (0 = carré plein,
//             pour iOS et « maskable » qui découpent eux-mêmes) ;
//   part    : largeur de l'astérisque, en part de la taille.
function icone({ taille, arrondi, part }) {
  const a = taille * part
  const decalage = (taille - a) / 2
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${taille}" height="${taille}" viewBox="0 0 ${taille} ${taille}">
  <rect width="${taille}" height="${taille}" rx="${taille * arrondi}" fill="${NOIR}"/>
  <svg x="${decalage}" y="${decalage}" width="${a}" height="${a}" viewBox="153 153 717 717">
    <path d="${ASTERISQUE}" fill="${BLANC}" fill-rule="evenodd"/>
  </svg>
</svg>
`
}

// Proportions lues sur la planche B3 : coins à environ 22 %,
// astérisque plus gros dans les petites tailles pour rester lisible.
const MODELES = {
  favicon: { arrondi: 0.22, part: 0.74 },
  app: { arrondi: 0.22, part: 0.62 },
  plein: { arrondi: 0, part: 0.58 },       // iPhone : iOS arrondit lui-même
  masquable: { arrondi: 0, part: 0.5 },    // reste dans le cercle de 80 %
}

function png(svg, taille, destination) {
  const dossier = mkdtempSync(join(tmpdir(), 'moodio-icone-'))
  const source = join(dossier, 'icone.svg')
  writeFileSync(source, svg)
  execFileSync(CHROME, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--default-background-color=00000000',   // coins arrondis transparents
    `--window-size=${taille},${taille}`,
    `--screenshot=${destination}`,
    `file://${source}`,
  ], { stdio: 'ignore' })
  console.log(`  ${destination.replace(racine, '')}`)
}

mkdirSync(join(publicDir, 'icones'), { recursive: true })

writeFileSync(join(publicDir, 'favicon.svg'), icone({ taille: 32, ...MODELES.favicon }))
console.log('  public/favicon.svg')
png(icone({ taille: 180, ...MODELES.plein }), 180, join(publicDir, 'apple-touch-icon.png'))
png(icone({ taille: 192, ...MODELES.app }), 192, join(publicDir, 'icones/icone-192.png'))
png(icone({ taille: 512, ...MODELES.app }), 512, join(publicDir, 'icones/icone-512.png'))
png(icone({ taille: 512, ...MODELES.masquable }), 512, join(publicDir, 'icones/icone-masquable-512.png'))
console.log('Icônes à jour.')
