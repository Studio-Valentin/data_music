// =============================================================
// retours.js — Les avis envoyés avec le bouton « Avis » du site.
//
// Ouvert à TOUS (visiteurs compris) : c'est fait pour recueillir des
// retours. Pour éviter les abus :
//   - l'en-tête Origin est contrôlé comme partout (voir securite.js) ;
//   - au plus quelques avis par adresse et par quart d'heure, comptés
//     EN MÉMOIRE : l'adresse IP n'est jamais écrite en base ;
//   - un champ « piège » invisible : un robot le remplit, une personne non.
//     On répond alors « ok » sans rien garder, pour ne pas l'aider.
//
// Ce qui est gardé : le texte, le type, la page, la taille de la fenêtre,
// la langue, et le membre si l'avis vient d'un compte connecté. Pour un
// visiteur, un e-mail peut être laissé librement pour recevoir une réponse.
// =============================================================
import { randomUUID } from 'node:crypto'
import * as v from '../validation.js'
import { requeteInvalide } from '../erreurs.js'
import { creerCompteur } from '../securite.js'

// Au plus 5000 avis gardés : au-delà, on refuse plutôt que de remplir la base.
const MAX_TOTAL = 5000

export default async function retours(app, { config, base }) {
  const { limites } = config
  const parAdresse = creerCompteur({ max: limites.retoursParAdresse, fenetreMs: limites.fenetreMs })

  app.post('/retours', async (requete, reponse) => {
    parAdresse.verifier(requete.ip)
    const corps = requete.body ?? {}
    if (typeof corps !== 'object') throw requeteInvalide()

    // Piège à robots : rien n'est gardé, mais la réponse est la même.
    if (typeof corps.site === 'string' && corps.site.trim()) {
      parAdresse.ajouter(requete.ip)
      return reponse.code(201).send({ ok: true })
    }

    const ligne = {
      id: randomUUID(),
      utilisateur_id: requete.utilisateur?.id ?? null,
      type: v.typeRetour(corps.type),
      message: v.messageRetour(corps.message),
      page: v.pageRetour(corps.page),
      ecran: v.ecranRetour(corps.ecran),
      langue: v.langueRetour(corps.langue),
      // Un membre est déjà identifié par son compte : pas d'e-mail en plus.
      contact: requete.utilisateur ? null : corps.contact ? v.email(corps.contact) : null,
      cree_le: new Date(),
    }

    const { total } = await base('retours').count({ total: '*' }).first()
    if (total >= MAX_TOTAL) throw requeteInvalide('erreurs.limite')
    parAdresse.ajouter(requete.ip)
    await base('retours').insert(ligne)
    return reponse.code(201).send({ ok: true })
  })
}
