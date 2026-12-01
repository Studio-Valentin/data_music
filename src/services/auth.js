// =============================================================
// auth.js — Comptes : connexion, inscription, profil.
// Choisit la version démo (navigateur) ou API (serveur) : voir mode.js.
// =============================================================
import * as demo from './demo/auth'
import * as api from './api/auth'
import { MODE_API } from './mode'

export const {
  chargerSession,
  inscription,
  connexion,
  connexionFournisseur,
  verifierUsername,
  definirUsername,
  passerUsername,
  modifierProfil,
  changerMotDePasse,
  motDePasseOublie,
  deconnexion,
  supprimerCompte,
} = MODE_API ? api : demo
