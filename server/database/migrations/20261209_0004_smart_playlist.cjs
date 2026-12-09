// =============================================================
// « Smart playlist » : l'auteur peut demander que sa playlist s'affiche
// dans un ordre calculé pour bien s'enchaîner (tonalité et BPM).
//
// On enregistre seulement le CHOIX (oui / non). L'ordre calculé n'est pas
// enregistré : la colonne "rang" garde l'ordre d'origine (import ou choix à
// la main), qui revient tel quel quand on désactive l'option.
//
// Colonne ajoutée avec une valeur par défaut : l'ancienne version de l'API
// continue de fonctionner pendant le déploiement.
// =============================================================
exports.up = async function up(base) {
  await base.raw('ALTER TABLE playlists ADD COLUMN smart BOOLEAN NOT NULL DEFAULT FALSE')
}

// Développement et tests seulement.
exports.down = async function down(base) {
  await base.raw('ALTER TABLE playlists DROP COLUMN smart')
}

exports.config = { transaction: false }
