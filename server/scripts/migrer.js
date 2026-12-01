// =============================================================
// migrer.js — Applique les migrations sur la base de DÉVELOPPEMENT.
// En production, c'est le script de démarrage du conteneur qui s'en charge,
// après une sauvegarde (voir 03_Mise_en_ligne_Serveur.md).
// =============================================================
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { lireConfig } from '../src/config.js'
import { ouvrirBase } from '../src/base.js'

const fichier = fileURLToPath(new URL('../.env', import.meta.url))
if (existsSync(fichier)) process.loadEnvFile(fichier)
const config = lireConfig()
// Sécurité : jamais à travers un tunnel vers la base de production (port 3307).
if (config.production || !['127.0.0.1', 'localhost'].includes(config.mysql.host) || config.mysql.port !== 3310) {
  console.error('Refus : ce script ne modifie que la base locale (127.0.0.1:3310).')
  process.exit(1)
}
const base = ouvrirBase(config)
const [, fichiers] = await base.migrate.latest()
console.log(fichiers.length ? `Migrations appliquées : ${fichiers.join(', ')}` : 'Base déjà à jour.')
await base.destroy()
