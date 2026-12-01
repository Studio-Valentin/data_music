// =============================================================
// videos.js — Vidéo YouTube proposée par un membre pour un morceau.
// Elle est PERSONNELLE : personne ne change ce que les autres écoutent.
// =============================================================
import * as v from '../validation.js'
import { requeteInvalide } from '../erreurs.js'

const MAX = 20000

export default async function videos(app, { base, securite }) {
  app.addHook('preHandler', securite.exigerMembre)
  const cle = (requete) => ({ utilisateur_id: requete.utilisateur.id, morceau_id: v.morceauId(requete.query.morceau) })

  app.get('/videos', async (requete) => {
    const ligne = await base('videos_proposees').where(cle(requete)).first('video_id')
    return { videoId: ligne?.video_id ?? null }
  })

  app.put('/videos', async (requete) => {
    const video_id = v.videoId(requete.body?.videoId)
    const { total } = await base('videos_proposees').where({ utilisateur_id: requete.utilisateur.id }).count({ total: '*' }).first()
    if (total >= MAX) throw requeteInvalide('erreurs.limite')
    await base('videos_proposees')
      .insert({ ...cle(requete), video_id, proposee_le: new Date() })
      .onConflict()
      .merge(['video_id', 'proposee_le'])
    return { videoId: video_id }
  })

  app.delete('/videos', async (requete, reponse) => {
    await base('videos_proposees').where(cle(requete)).del()
    return reponse.code(204).send()
  })
}
