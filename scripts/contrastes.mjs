// =============================================================
// contrastes.mjs — Vérifie les contrastes des jetons de couleur.
//
// Lancement : npm run contrastes
//
// Lit src/styles/tokens.css, reconstitue les thèmes clair et sombre,
// puis mesure chaque paire listée dans src/utils/contraste.js.
// Sort en erreur (code 1) si une paire est sous son minimum : on
// peut donc le lancer avant chaque PR qui touche aux couleurs.
// =============================================================
import { readFileSync } from 'node:fs'
import { contraste, PAIRES } from '../src/utils/contraste.js'

const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8')

// Récupère les déclarations "--nom: #couleur;" d'un bloc de CSS.
function couleurs(bloc) {
  const jetons = {}
  for (const [, nom, valeur] of bloc.matchAll(/(--[a-z0-9-]+):\s*(#[0-9a-f]{3,6})\b/gi)) {
    jetons[nom] = valeur
  }
  return jetons
}

// Thème clair : le premier bloc :root. Thème sombre : le bloc :root
// placé dans @media (prefers-color-scheme: dark), qui REMPLACE
// certaines valeurs du clair (d'où la fusion avec ...clair).
const clair = couleurs(css.match(/:root\s*{([^}]*)}/)[1])
const blocSombre = css.match(/prefers-color-scheme:\s*dark\)\s*{\s*:root\s*{([^}]*)}/)
const sombre = { ...clair, ...couleurs(blocSombre ? blocSombre[1] : '') }

let echecs = 0
for (const [nomTheme, theme] of [['clair', clair], ['sombre', sombre]]) {
  console.log(`\nThème ${nomTheme}`)
  for (const [avant, fond, minimum, usage] of PAIRES) {
    if (!theme[avant] || !theme[fond]) {
      console.log(`  ✗ ${usage} : jeton introuvable (${avant} ou ${fond})`)
      echecs++
      continue
    }
    const ratio = contraste(theme[avant], theme[fond])
    const ok = ratio >= minimum
    if (!ok) echecs++
    const mesure = `${ratio.toFixed(2)}:1`.padStart(8)
    console.log(`  ${ok ? '✓' : '✗'} ${mesure}  (min ${minimum})  ${usage}  ${avant} sur ${fond}`)
  }
}

if (echecs) {
  console.error(`\n${echecs} contraste(s) insuffisant(s).`)
  process.exit(1)
}
console.log('\nTous les contrastes sont suffisants.')
