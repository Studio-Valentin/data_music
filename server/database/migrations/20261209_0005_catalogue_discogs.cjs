// =============================================================
// Catalogue Discogs : les fiches déjà lues sont gardées ici.
//
// Pourquoi ? Discogs n'accepte qu'environ 60 demandes par minute. Afficher
// une collection de 500 disques en redemandant chaque fiche serait
// impossible. On garde donc une copie, déjà convertie au format du site,
// et on la redemande à Discogs quand elle devient trop ancienne.
//
//   cle    : 'disque:249504', 'resume:249504', 'artiste:1289', 'recherche:<empreinte>'…
//   donnees: la fiche, en JSON
//   maj_le : date de la dernière lecture chez Discogs
//
// Les images ne sont PAS copiées : seulement leur adresse chez Discogs.
// =============================================================
exports.up = async function up(base) {
  await base.raw(`
    CREATE TABLE catalogue_cache (
      cle VARCHAR(120) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
      donnees MEDIUMTEXT NOT NULL,
      maj_le DATETIME(3) NOT NULL,
      KEY anciennete (maj_le)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`)
}

// Développement et tests seulement.
exports.down = async function down(base) {
  await base.schema.dropTableIfExists('catalogue_cache')
}

exports.config = { transaction: false }
