// =============================================================
// api/retours.js — Envoyer un avis (bouton « Avis »), avec le serveur.
// Réservé aux membres.
// =============================================================
import { appel } from './client'

// retour : { type, message, page, ecran, langue, repere? }
export const envoyerRetour = (retour) => appel('POST', '/retours', retour)
