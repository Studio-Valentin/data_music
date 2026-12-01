// =============================================================
// BPM, tonalité, genre et label des morceaux (import rekordbox).
//
// On AJOUTE seulement des colonnes facultatives : l'ancienne version de l'API
// continue de fonctionner pendant le déploiement.
// - bpm        : 2 décimales (ex. 124.98)
// - tonalite   : notation Camelot (ex. 8A)
// - source_bpm : d'où vient l'information ('rekordbox', 'utilisateur'…)
// =============================================================
exports.up = async function up(base) {
  await base.raw(`
    ALTER TABLE playlist_morceaux
      ADD COLUMN bpm DECIMAL(5, 2) UNSIGNED NULL,
      ADD COLUMN tonalite VARCHAR(3) CHARACTER SET ascii COLLATE ascii_bin NULL,
      ADD COLUMN source_bpm VARCHAR(20) CHARACTER SET ascii COLLATE ascii_bin NULL,
      ADD COLUMN genre VARCHAR(100) NULL,
      ADD COLUMN label VARCHAR(200) NULL`)
}

// Développement et tests seulement.
exports.down = async function down(base) {
  await base.raw('ALTER TABLE playlist_morceaux DROP COLUMN bpm, DROP COLUMN tonalite, DROP COLUMN source_bpm, DROP COLUMN genre, DROP COLUMN label')
}

exports.config = { transaction: false }
