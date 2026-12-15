// =============================================================
// listes.js — Collection et wantlist du membre connecté.
// Chaque route renvoie les deux listes à jour.
// =============================================================
import * as v from '../validation.js'
import { requeteInvalide } from '../erreurs.js'

const MAX = 20000 // disques par liste

export async function lireListes(base, utilisateurId) {
  const lignes = await base('listes_disques')
    .where({ utilisateur_id: utilisateurId })
    .orderBy([{ column: 'ajoute_le', order: 'desc' }, 'disque_id'])
  const de = (liste) =>
    lignes
      .filter((l) => l.liste === liste)
      .map((l) => ({ id: l.disque_id, ajouteLe: l.ajoute_le, ...(l.note ? { note: l.note } : {}) }))
  return { collection: de('collection'), wantlist: de('wantlist') }
}

export default async function listes(app, { base, securite }) {
  app.addHook('preHandler', securite.exigerMembre)
  const mesListes = (requete) => lireListes(base, requete.utilisateur.id)

  // "ignore" : si le disque est déjà là, on ne change rien (pas de doublon).
  const ajouter = (t, utilisateur_id, liste, disque_id) =>
    t('listes_disques').insert({ utilisateur_id, liste, disque_id, ajoute_le: new Date() }).onConflict().ignore()

  async function verifierPlace(utilisateur_id, liste) {
    const { total } = await base('listes_disques').where({ utilisateur_id, liste }).count({ total: '*' }).first()
    if (total >= MAX) throw requeteInvalide('erreurs.limite')
  }

  app.get('/listes', mesListes)

  // Ajouter à la collection un disque de la wantlist l'en retire : on ne
  // cherche plus un disque qu'on possède (même transaction : jamais à moitié).
  app.put('/listes/:liste/:disqueId', async (requete) => {
    const liste = v.liste(requete.params.liste)
    const utilisateur_id = requete.utilisateur.id
    const disque_id = v.disqueId(requete.params.disqueId)
    await verifierPlace(utilisateur_id, liste)
    await base.transaction(async (t) => {
      if (liste === 'collection') await t('listes_disques').where({ utilisateur_id, liste: 'wantlist', disque_id }).del()
      await ajouter(t, utilisateur_id, liste, disque_id)
    })
    return mesListes(requete)
  })

  app.delete('/listes/:liste/:disqueId', async (requete) => {
    const cle = { utilisateur_id: requete.utilisateur.id, liste: v.liste(requete.params.liste), disque_id: v.disqueId(requete.params.disqueId) }
    await base('listes_disques').where(cle).del()
    return mesListes(requete)
  })

  app.patch('/listes/collection/:disqueId', async (requete) => {
    const cle = { utilisateur_id: requete.utilisateur.id, liste: 'collection', disque_id: v.disqueId(requete.params.disqueId) }
    await base('listes_disques').where(cle).update({ note: v.note(requete.body?.note) })
    return mesListes(requete)
  })

  // De la wantlist vers la collection, en une seule fois (bouton « Collection »
  // d'un disque de la wantlist ; équivaut désormais à PUT /listes/collection/…).
  app.post('/listes/achats', async (requete) => {
    const utilisateur_id = requete.utilisateur.id
    const disque_id = v.disqueId(requete.body?.disqueId)
    await verifierPlace(utilisateur_id, 'collection')
    await base.transaction(async (t) => {
      await t('listes_disques').where({ utilisateur_id, liste: 'wantlist', disque_id }).del()
      await ajouter(t, utilisateur_id, 'collection', disque_id)
    })
    return mesListes(requete)
  })
}
