// =============================================================
// Playlists collaboratives : l'auteur d'une playlist invite des membres
// (parmi ses abonnés) à y ajouter, retirer et réordonner des morceaux.
//
// - playlist_collaborateurs : "utilisateur_id peut modifier les morceaux de
//   playlist_id". Seul l'auteur garde la main sur le nom, la visibilité,
//   l'option smart et la suppression.
// - playlist_morceaux.ajoute_par : qui a ajouté le morceau (affiché dans une
//   playlist collaborative). NULL pour les morceaux d'avant cette version, ou
//   si ce membre a supprimé son compte (ON DELETE SET NULL : le morceau reste).
//
// Supprimer la playlist ou le membre supprime le lien (ON DELETE CASCADE).
// Nouvelle table et colonne facultative : l'ancienne version de l'API continue
// de fonctionner pendant le déploiement.
// =============================================================
exports.up = async function up(base) {
  await base.raw(`
    CREATE TABLE playlist_collaborateurs (
      playlist_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      utilisateur_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      ajoute_le DATETIME(3) NOT NULL,
      PRIMARY KEY (playlist_id, utilisateur_id),
      KEY utilisateur (utilisateur_id),
      CONSTRAINT collaborateurs_playlist FOREIGN KEY (playlist_id) REFERENCES playlists (id) ON DELETE CASCADE,
      CONSTRAINT collaborateurs_utilisateur FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`)

  await base.raw(`
    ALTER TABLE playlist_morceaux
      ADD COLUMN ajoute_par CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
      ADD CONSTRAINT morceaux_ajoute_par FOREIGN KEY (ajoute_par) REFERENCES utilisateurs (id) ON DELETE SET NULL`)
}

// Développement et tests seulement.
exports.down = async function down(base) {
  await base.raw('ALTER TABLE playlist_morceaux DROP FOREIGN KEY morceaux_ajoute_par, DROP COLUMN ajoute_par')
  await base.schema.dropTableIfExists('playlist_collaborateurs')
}

exports.config = { transaction: false }
