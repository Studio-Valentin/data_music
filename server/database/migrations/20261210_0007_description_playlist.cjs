// =============================================================
// Description d'une playlist (facultative, 200 caractères au plus),
// écrite par son auteur : « warm-up deep house », « pour le dimanche »…
//
// Colonne facultative : l'ancienne version de l'API continue de
// fonctionner pendant le déploiement.
// =============================================================
exports.up = async function up(base) {
  await base.raw('ALTER TABLE playlists ADD COLUMN description VARCHAR(200) NULL AFTER nom')
}

// Développement et tests seulement.
exports.down = async function down(base) {
  await base.raw('ALTER TABLE playlists DROP COLUMN description')
}

exports.config = { transaction: false }
