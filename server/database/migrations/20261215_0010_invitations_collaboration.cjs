// =============================================================
// Invitations à collaborer : l'invité doit ACCEPTER avant de pouvoir
// modifier les morceaux d'une playlist.
//
// - playlist_collaborateurs.statut : 'en_attente' tant que l'invité n'a pas
//   répondu, 'accepte' ensuite. Refuser une invitation supprime la ligne.
// - Les collaborateurs déjà en place deviennent 'accepte' (valeur par défaut) :
//   rien ne change pour eux.
// - Index (utilisateur_id, statut) : « mes invitations en attente », lu à
//   chaque calcul des notifications.
//
// Colonne avec valeur par défaut : l'ancienne version de l'API continue de
// fonctionner pendant le déploiement (ses invitations sont acceptées d'office,
// comme avant).
// =============================================================
exports.up = async function up(base) {
  await base.raw(`
    ALTER TABLE playlist_collaborateurs
      ADD COLUMN statut ENUM('accepte', 'en_attente') NOT NULL DEFAULT 'accepte' AFTER utilisateur_id,
      ADD KEY invitations (utilisateur_id, statut)`)
}

// Développement et tests seulement.
exports.down = async function down(base) {
  await base.raw('ALTER TABLE playlist_collaborateurs DROP KEY invitations, DROP COLUMN statut')
}

exports.config = { transaction: false }
