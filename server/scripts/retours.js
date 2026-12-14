// =============================================================
// retours.js — Lire les avis laissés avec le bouton « Avis » (LECTURE SEULE).
//
//   npm run retours            les 30 plus récents
//   npm run retours -- 100     les 100 plus récents
//
// Se connecte à la base désignée par server/.env (en local : la base de
// développement). Ne modifie jamais rien. Les e-mails laissés par des
// visiteurs sont des données personnelles : à ne pas copier ailleurs.
// =============================================================
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { lireConfig } from '../src/config.js'
import { ouvrirBase } from '../src/base.js'

const fichier = fileURLToPath(new URL('../.env', import.meta.url))
if (existsSync(fichier)) process.loadEnvFile(fichier)
const nombre = Math.min(Math.max(Number(process.argv[2]) || 30, 1), 1000)
const base = ouvrirBase(lireConfig())
const lignes = await base('retours as r')
  .leftJoin('utilisateurs as u', 'u.id', 'r.utilisateur_id')
  .orderBy('r.cree_le', 'desc')
  .limit(nombre)
  .select('r.cree_le', 'r.type', 'r.message', 'r.page', 'r.ecran', 'r.langue', 'r.contact', 'u.username', 'r.utilisateur_id')
for (const l of lignes.reverse()) {
  const auteur = l.utilisateur_id ? `membre ${l.username ? '@' + l.username : '(sans username)'}` : `visiteur${l.contact ? ' <' + l.contact + '>' : ''}`
  console.log(`\n[${l.cree_le.toISOString().slice(0, 16).replace('T', ' ')}] ${l.type} · ${auteur} · ${l.page} · ${l.ecran ?? '?'} · ${l.langue ?? '?'}\n${l.message}`)
}
console.log(`\n${lignes.length} avis affiché(s).`)
await base.destroy()
