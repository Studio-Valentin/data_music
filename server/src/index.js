// =============================================================
// index.js — Démarre l'API.
// =============================================================
import { lireConfig } from './config.js'
import { migrationsEnAttente, ouvrirBase } from './base.js'
import { creerApp } from './app.js'

let config
try {
  config = lireConfig()
} catch (e) {
  console.error(e.message) // nom de la variable fautive, jamais sa valeur
  process.exit(1)
}
const base = ouvrirBase(config)

try {
  if ((await migrationsEnAttente(base)) > 0) {
    console.error('Migrations en attente : refus de démarrer.')
    process.exit(1)
  }
} catch (e) {
  console.error(`Base inaccessible ou incohérente (${e.code ?? e.name}) : refus de démarrer.`)
  process.exit(1)
}

const app = await creerApp({ config, base })
await app.listen({ host: config.hote, port: config.port })
if (!config.invitation) app.log.warn('INVITATION_CODE absent : inscriptions fermées')

// Arrêt propre : on termine les demandes en cours (Docker envoie SIGTERM).
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, async () => {
    await app.close()
    await base.destroy()
    process.exit(0)
  })
}
