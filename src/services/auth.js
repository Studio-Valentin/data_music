// =============================================================
// auth.js — Comptes : connexion, inscription, profil.
// Les données sont sur le serveur (dossier server/) : voir api/auth.js.
// =============================================================

export {
  chargerSession,
  inscription,
  connexion,
  verifierUsername,
  definirUsername,
  passerUsername,
  modifierProfil,
  changerMotDePasse,
  deconnexion,
  supprimerCompte,
} from './api/auth'
