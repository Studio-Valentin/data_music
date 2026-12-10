// =============================================================
// Vidéos obtenues avec l'API YouTube (import d'une playlist).
//
// Les règles de YouTube n'autorisent à garder ces données que 30 jours sans
// les revérifier. On note donc, pour chaque vidéo importée, la date de la
// dernière vérification : le serveur les redemande à YouTube avant l'échéance
// (voir src/youtube/service.js).
//
// Nouvelle table : l'ancienne version de l'API continue de fonctionner
// pendant le déploiement.
// =============================================================
exports.up = async function up(base) {
  await base.raw(`
    CREATE TABLE youtube_videos (
      video_id CHAR(11) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
      verifie_le DATETIME(3) NOT NULL,
      KEY anciennete (verifie_le)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`)
}

// Développement et tests seulement.
exports.down = async function down(base) {
  await base.schema.dropTableIfExists('youtube_videos')
}

exports.config = { transaction: false }
