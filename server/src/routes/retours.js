// =============================================================
// retours.js — Les avis envoyés avec le bouton « Avis » du site.
//
// Réservé aux MEMBRES. Pour éviter les abus :
//   - l'en-tête Origin et le jeton CSRF sont contrôlés comme partout
//     (voir securite.js) ;
//   - au plus 10 avis par membre et par quart d'heure, comptés EN MÉMOIRE ;
//   - la table est plafonnée à 5 000 lignes.
// Les usernames de RETOURS_SANS_LIMITE (par défaut « carlito ») échappent
// à ces deux limites.
//
// Ce qui est gardé : le texte, le type, la page, la taille de la fenêtre,
// la langue, le membre, et le repère épinglé s'il y en a un. Ni adresse IP
// ni e-mail (le membre est déjà identifié par son compte).
// =============================================================
import { randomUUID } from 'node:crypto'
import * as v from '../validation.js'
import { requeteInvalide } from '../erreurs.js'
import { creerCompteur } from '../securite.js'

const MAX_TOTAL = 5000

export default async function retours(app, { config, base, securite }) {
  const parMembre = creerCompteur({ max: config.limites.retoursParMembre, fenetreMs: config.limites.fenetreMs })

  app.post('/retours', { preHandler: securite.exigerMembre }, async (requete, reponse) => {
    const membre = requete.utilisateur
    const illimite = config.retoursSansLimite.includes(String(membre.username ?? '').toLowerCase())
    if (!illimite) parMembre.verifier(membre.id)

    const corps = requete.body
    if (!corps || typeof corps !== 'object') throw requeteInvalide()
    const ligne = {
      id: randomUUID(),
      utilisateur_id: membre.id,
      type: v.typeRetour(corps.type),
      message: v.messageRetour(corps.message),
      page: v.pageRetour(corps.page),
      ...(v.repereRetour(corps.repere) ?? { repere_x: null, repere_y: null, repere_cible: null }),
      ecran: v.ecranRetour(corps.ecran),
      langue: v.langueRetour(corps.langue),
      cree_le: new Date(),
    }

    if (!illimite) {
      const { total } = await base('retours').count({ total: '*' }).first()
      if (total >= MAX_TOTAL) throw requeteInvalide('erreurs.limite')
      parMembre.ajouter(membre.id)
    }
    await base('retours').insert(ligne)
    return reponse.code(201).send({ ok: true })
  })
}
