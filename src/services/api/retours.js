// =============================================================
// api/retours.js — Envoyer un avis (bouton « Avis »), avec le serveur.
// Ouvert aux visiteurs comme aux membres.
// =============================================================
import { appel } from './client'

// retour : { type, message, page, ecran, langue, contact?, site? }
export const envoyerRetour = (retour) => appel('POST', '/retours', retour)
