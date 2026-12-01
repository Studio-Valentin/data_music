// =============================================================
// base.js — Connexion à MySQL, grâce à Knex.
//
// Knex construit les requêtes SQL et sépare toujours le texte de la requête
// et les valeurs : un texte saisi par quelqu'un ne peut donc jamais être
// exécuté comme du SQL (protection contre "l'injection SQL").
// =============================================================
import knex from 'knex'

export function ouvrirBase(config) {
  const { connexions, ...connection } = config.mysql
  return knex({
    client: 'mysql2',
    connection: { ...connection, timezone: 'Z', connectTimeout: 10000 }, // dates en heure universelle
    pool: { min: 0, max: connexions },
    acquireConnectionTimeout: 10000,
    migrations: { directory: config.migrations, loadExtensions: ['.cjs'], tableName: 'knex_migrations' },
  })
}

// L'API ne doit pas tourner avec une base en retard sur le code.
export async function migrationsEnAttente(base) {
  const [, enAttente] = await base.migrate.list()
  return enAttente.length
}

// Deux lignes identiques dans une colonne "unique" (e-mail, username…)
export const estDoublon = (erreur) => erreur?.code === 'ER_DUP_ENTRY'
