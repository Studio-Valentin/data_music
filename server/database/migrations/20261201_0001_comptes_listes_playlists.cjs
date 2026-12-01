// =============================================================
// Première migration : comptes, sessions, listes, playlists, vidéos.
//
// ⚠️ Une migration déjà appliquée ne se modifie JAMAIS : pour changer la
// base, on ajoute un nouveau fichier (le numéro donne l'ordre).
//
// - "ON DELETE CASCADE" : supprimer un membre supprime toutes ses données
//   (droit à l'effacement, RGPD).
// - Les identifiants sont comparés à la lettre près (ascii_bin / utf8mb4_bin).
//   Le username, lui, ignore la casse : "Digger" et "digger" sont le même nom.
// =============================================================
exports.up = async function up(base) {
  await base.raw(`
    CREATE TABLE utilisateurs (
      id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
      email VARCHAR(254) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
      mot_de_passe VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      username VARCHAR(20) CHARACTER SET ascii COLLATE ascii_general_ci NULL,
      est_public TINYINT(1) NOT NULL DEFAULT 0,
      photo VARCHAR(80) CHARACTER SET ascii COLLATE ascii_bin NULL,
      cree_le DATETIME(3) NOT NULL,
      UNIQUE KEY email_unique (email),
      UNIQUE KEY username_unique (username),
      UNIQUE KEY photo_unique (photo)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`)

  await base.raw(`
    CREATE TABLE sessions (
      id CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
      utilisateur_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      creee_le DATETIME(3) NOT NULL,
      expire_le DATETIME(3) NOT NULL,
      KEY expire (expire_le),
      CONSTRAINT sessions_utilisateur FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`)

  await base.raw(`
    CREATE TABLE listes_disques (
      utilisateur_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      liste ENUM('collection', 'wantlist') NOT NULL,
      disque_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      note TINYINT UNSIGNED NULL,
      ajoute_le DATETIME(3) NOT NULL,
      PRIMARY KEY (utilisateur_id, liste, disque_id),
      CONSTRAINT listes_utilisateur FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`)

  await base.raw(`
    CREATE TABLE playlists (
      id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
      proprietaire_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      nom VARCHAR(60) NOT NULL,
      est_publique TINYINT(1) NOT NULL DEFAULT 0,
      origine ENUM('creee', 'youtube', 'rekordbox') NOT NULL DEFAULT 'creee',
      creee_le DATETIME(3) NOT NULL,
      modifiee_le DATETIME(3) NOT NULL,
      KEY proprietaire (proprietaire_id, modifiee_le),
      CONSTRAINT playlists_proprietaire FOREIGN KEY (proprietaire_id) REFERENCES utilisateurs (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`)

  // On garde une copie du morceau (titre, artiste…) : plus tard, un morceau
  // importé n'existera pas forcément dans le catalogue.
  await base.raw(`
    CREATE TABLE playlist_morceaux (
      playlist_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      morceau_id VARCHAR(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
      rang INT UNSIGNED NOT NULL,
      titre VARCHAR(300) NOT NULL,
      artiste VARCHAR(300) NOT NULL,
      disque_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
      disque_titre VARCHAR(300) NULL,
      position_disque VARCHAR(20) NULL,
      annee SMALLINT UNSIGNED NULL,
      video_id CHAR(11) CHARACTER SET ascii COLLATE ascii_bin NULL,
      ajoute_le DATETIME(3) NOT NULL,
      PRIMARY KEY (playlist_id, morceau_id),
      KEY ordre (playlist_id, rang),
      CONSTRAINT morceaux_playlist FOREIGN KEY (playlist_id) REFERENCES playlists (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`)

  // Vidéo proposée par un membre : elle ne change que ce que LUI écoute.
  await base.raw(`
    CREATE TABLE videos_proposees (
      utilisateur_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      morceau_id VARCHAR(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
      video_id CHAR(11) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      proposee_le DATETIME(3) NOT NULL,
      PRIMARY KEY (utilisateur_id, morceau_id),
      CONSTRAINT videos_utilisateur FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`)
}

// Retour arrière : pour le développement et les tests seulement.
// En production, on corrige toujours en ajoutant une migration.
exports.down = async function down(base) {
  for (const table of ['videos_proposees', 'playlist_morceaux', 'playlists', 'listes_disques', 'sessions', 'utilisateurs']) {
    await base.schema.dropTableIfExists(table)
  }
}

// MySQL ne sait pas annuler un CREATE TABLE : la transaction serait trompeuse.
exports.config = { transaction: false }
