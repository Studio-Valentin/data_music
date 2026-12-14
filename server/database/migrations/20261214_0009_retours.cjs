// =============================================================
// Retours : les avis laissés par les membres avec le bouton « Avis » du site.
//
// - utilisateur_id : le membre qui écrit. Supprimer son compte supprime
//   ses retours (ON DELETE CASCADE), comme tout le reste de ses données.
// - page : le chemin de la page (« /disque/123 »), sans paramètres de
//   recherche. ecran : la taille de la fenêtre (« 390x844 »), utile pour
//   reproduire un défaut d'affichage. Ni adresse IP ni navigateur.
// - repere_* : le repère épinglé sur la page, facultatif. repere_x : sa
//   position horizontale en % de la largeur de la page ; repere_y : sa
//   position verticale en pixels depuis le haut de la page ; repere_cible :
//   l'élément désigné (« button.btn « Créer un compte » »).
//
// Nouvelle table : l'ancienne version de l'API continue de fonctionner
// pendant le déploiement.
// =============================================================
exports.up = async function up(base) {
  await base.raw(`
    CREATE TABLE retours (
      id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
      utilisateur_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      type ENUM('idee', 'probleme', 'autre') NOT NULL,
      message TEXT NOT NULL,
      page VARCHAR(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
      repere_x DECIMAL(5,2) NULL,
      repere_y INT UNSIGNED NULL,
      repere_cible VARCHAR(160) NULL,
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
