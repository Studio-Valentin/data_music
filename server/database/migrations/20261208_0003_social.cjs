// =============================================================
// Volet social : abonnements entre membres, playlists suivies.
//
// - abonnements : "abonne_id suit suivi_id". statut 'en_attente' tant qu'un
//   profil privé n'a pas accepté la demande.
// - playlists_suivies : playlists d'autres membres affichées dans "Mes playlists".
// Supprimer un membre ou une playlist supprime ces liens (ON DELETE CASCADE).
// (Pas de règle CHECK "on ne se suit pas soi-même" : MySQL l'interdit sur une
// colonne à suppression en cascade. C'est l'API qui le vérifie.)
// =============================================================
exports.up = async function up(base) {
  await base.raw(`
    CREATE TABLE abonnements (
      abonne_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      suivi_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      statut ENUM('accepte', 'en_attente') NOT NULL,
      cree_le DATETIME(3) NOT NULL,
      PRIMARY KEY (abonne_id, suivi_id),
      KEY suivi (suivi_id, statut),
      CONSTRAINT abonnements_abonne FOREIGN KEY (abonne_id) REFERENCES utilisateurs (id) ON DELETE CASCADE,
      CONSTRAINT abonnements_suivi FOREIGN KEY (suivi_id) REFERENCES utilisateurs (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`)

  await base.raw(`
    CREATE TABLE playlists_suivies (
      utilisateur_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      playlist_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      suivie_le DATETIME(3) NOT NULL,
      PRIMARY KEY (utilisateur_id, playlist_id),
      KEY playlist (playlist_id),
      CONSTRAINT suivies_utilisateur FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs (id) ON DELETE CASCADE,
      CONSTRAINT suivies_playlist FOREIGN KEY (playlist_id) REFERENCES playlists (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`)
}

// Développement et tests seulement.
exports.down = async function down(base) {
  await base.schema.dropTableIfExists('playlists_suivies')
  await base.schema.dropTableIfExists('abonnements')
}

exports.config = { transaction: false }
