// =============================================================
// Retours : les avis laissés par les visiteurs et les membres avec le
// bouton « Avis » du site.
//
// - utilisateur_id : le membre connecté qui écrit ; NULL pour un visiteur.
//   Supprimer son compte supprime ses retours (ON DELETE CASCADE), comme
//   tout le reste de ses données.
// - contact : e-mail laissé librement par un visiteur qui souhaite une
//   réponse (facultatif).
// - page : le chemin de la page (« /disque/123 »), sans paramètres de
//   recherche. ecran : la taille de la fenêtre (« 390x844 »), utile pour
//   reproduire un défaut d'affichage. Ni adresse IP ni navigateur.
//
// Nouvelle table : l'ancienne version de l'API continue de fonctionner
// pendant le déploiement.
// =============================================================
exports.up = async function up(base) {
  await base.raw(`
    CREATE TABLE retours (
      id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
      utilisateur_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
      type ENUM('idee', 'probleme', 'autre') NOT NULL,
      message TEXT NOT NULL,
      contact VARCHAR(254) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL,
      page VARCHAR(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
      ecran VARCHAR(12) CHARACTER SET ascii COLLATE ascii_bin NULL,
      langue CHAR(2) CHARACTER SET ascii COLLATE ascii_bin NULL,
      cree_le DATETIME(3) NOT NULL,
      KEY recents (cree_le),
      KEY par_utilisateur (utilisateur_id),
      CONSTRAINT retours_utilisateur FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`)
}

// Développement et tests seulement.
exports.down = async function down(base) {
  await base.schema.dropTableIfExists('retours')
}

exports.config = { transaction: false }
