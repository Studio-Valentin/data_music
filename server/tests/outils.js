// =============================================================
// outils.js — Prépare l'API et une base VIDE pour les tests.
//
// ⚠️ Les tests effacent la base : ils refusent toute base dont le nom ne
// finit pas par "_test".
// =============================================================
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { creerApp } from '../src/app.js'
import { ouvrirBase } from '../src/base.js'
import { lireConfig } from '../src/config.js'

export const ORIGINE = 'http://localhost:5173'
export const INVITATION = 'code-des-tests'
export const MDP = 'un-bon-mot-de-passe'

export const ENV = {
  PUBLIC_URL: ORIGINE,
  MYSQL_HOST: process.env.MYSQL_HOST || '127.0.0.1',
  MYSQL_PORT: process.env.MYSQL_PORT || '3310',
  MYSQL_DATABASE: process.env.MYSQL_DATABASE_TEST || 'data_music_test',
  MYSQL_USER: process.env.MYSQL_USER || 'data_music_app',
  MYSQL_PASSWORD: process.env.MYSQL_PASSWORD || 'local-seulement',
  SESSION_SECRET: 'tests-session-000000000000000000000000',
  CSRF_SECRET: 'tests-csrf-000000000000000000000000000',
  INVITATION_CODE: INVITATION,
  LIMITE_PAR_MINUTE: '100000',
  LIMITE_CONNEXION_ADRESSE: '100000',
}

export async function preparer(env = {}, { envoyerDiscogs, envoyerYouTube, envoyerBpm } = {}) {
  const dossier = mkdtempSync(join(tmpdir(), 'moodio-photos-'))
  const config = lireConfig({ ...ENV, UPLOADS_DIR: dossier, ...env })
  if (!config.mysql.database.endsWith('_test')) throw new Error('Refus : base de test attendue')
  const base = ouvrirBase(config)
  await base.migrate.rollback(undefined, true)
  await base.migrate.latest()
  const app = await creerApp({ config, base, journal: false, envoyerDiscogs, envoyerYouTube, envoyerBpm })
  return {
    app,
    base,
    config,
    dossier,
    nouveau: () => new Navigateur(app),
    fermer: async () => {
      await app.close()
      await base.destroy()
      rmSync(dossier, { recursive: true, force: true })
    },
  }
}

// Imite un navigateur : garde le cookie, envoie Origin et le jeton CSRF.
export class Navigateur {
  constructor(app) {
    this.app = app
    this.cookies = {}
    this.csrf = null
  }
  async appel(method, url, payload, entetes = {}) {
    const headers = { origin: ORIGINE, ...(this.csrf ? { 'x-csrf-token': this.csrf } : {}), ...entetes }
    for (const [nom, valeur] of Object.entries(headers)) if (valeur == null) delete headers[nom]
    const r = await this.app.inject({ method, url: '/api' + url, payload, headers, cookies: this.cookies })
    for (const c of r.cookies) {
      if (c.value) this.cookies[c.name] = c.value
      else delete this.cookies[c.name]
    }
    const type = String(r.headers['content-type'] ?? '')
    const corps = type.includes('json') ? r.json() : r.rawPayload
    if (corps?.csrf) this.csrf = corps.csrf
    return { statut: r.statusCode, corps, entetes: r.headers, cookies: r.cookies }
  }
  inscrire(email, plus = {}) {
    return this.appel('POST', '/inscription', { email, motDePasse: MDP, invitation: INVITATION, ...plus })
  }
}

export const morceau = (n) => ({
  id: `disque-${n}:A${n}`,
  titre: `Titre ${n}`,
  artiste: 'Artiste',
  disqueId: `disque-${n}`,
  disqueTitre: 'Disque',
  position: `A${n}`,
  annee: 1997,
  videoId: null,
  bpm: null,
  tonalite: null,
  sourceBpm: null,
  genre: null,
  label: null,
})

// La plus petite image WebP possible (1 × 1 pixel)
export const WEBP = Buffer.from('UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==', 'base64')
