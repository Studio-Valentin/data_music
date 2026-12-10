// =============================================================
// analyse.js — « Analyser la playlist » (auteur et collaborateurs).
//
//   POST /playlists/:id/analyse            lance l'analyse (en arrière-plan)
//   GET  /playlists/:id/analyse            avancement, puis propositions
//   POST /playlists/:id/analyse/appliquer  { choix: [{ morceauId, vinyle, bpm }] }
//
// L'état est gardé en mémoire, une analyse à la fois par membre : il ne
// sert que quelques minutes. Le serveur applique SES propositions (le site
// dit seulement lesquelles il accepte) : rien d'autre ne peut être écrit.
// =============================================================
import { ErreurApi, introuvable, requeteInvalide } from '../erreurs.js'
import * as v from '../validation.js'
import { peutModifierMorceaux } from '../regles/visibilite.js'
import { estCollaborateur, lirePlaylists } from './playlists.js'

const SIMULTANEES = 3 // analyses en même temps sur le site
const absente = () => introuvable('playlists.erreurs.introuvable')
const coupe = (texte, max) => (texte == null ? null : String(texte).slice(0, max))

export default async function analyse(app, { base, securite, analyse: service }) {
  const membre = { preHandler: securite.exigerMembre }
  const analyses = new Map() // utilisateurId → état

  // La playlist, si je peux modifier ses morceaux (auteur ou collaborateur)
  async function playlistModifiable(t, requete, verrou = false) {
    const id = v.uuid(requete.params.id)
    const moi = requete.utilisateur.id
    const requeteP = id && t('playlists').where({ id })
    const p = id && (await (verrou ? requeteP.forUpdate() : requeteP).first())
    if (!p || !peutModifierMorceaux(p, moi, await estCollaborateur(t, id, moi))) throw absente()
    return p
  }

  app.post('/playlists/:id/analyse', { ...membre, config: { rateLimit: { max: 20, timeWindow: '1 hour' } } }, async (requete, reponse) => {
    if (!service.actif()) throw new ErreurApi(503, 'analyse.erreurs.indisponible')
    const p = await playlistModifiable(base, requete)
    const moi = requete.utilisateur.id
    if (analyses.get(moi)?.etat === 'en_cours') throw new ErreurApi(409, 'analyse.erreurs.enCours')
    if ([...analyses.values()].filter((e) => e.etat === 'en_cours').length >= SIMULTANEES) throw new ErreurApi(503, 'analyse.erreurs.occupe')

    const [playlist] = await lirePlaylists(base, { id: p.id })
    const etat = { etat: 'en_cours', playlistId: p.id, total: 0, fait: 0, restants: 0, complets: 0, propositions: [], avertissements: [] }
    analyses.set(moi, etat)
    service
      .analyser(playlist.morceaux, etat)
      .then(() => (etat.etat = 'fini'))
      .catch((e) => {
        Object.assign(etat, { etat: 'erreur', erreur: e instanceof ErreurApi ? e.code : 'erreurs.serveur' })
        if (!(e instanceof ErreurApi)) requete.log.error({ genre: e.code ?? e.name }, 'analyse de playlist')
      })
    reponse.code(202)
    return etat
  })

  app.get('/playlists/:id/analyse', membre, async (requete) => {
    const etat = analyses.get(requete.utilisateur.id)
    return etat && etat.playlistId === requete.params.id ? etat : { etat: 'aucun' }
  })

  app.post('/playlists/:id/analyse/appliquer', membre, async (requete) => {
    const etat = analyses.get(requete.utilisateur.id)
    if (!etat || etat.etat !== 'fini' || etat.playlistId !== requete.params.id) throw requeteInvalide('analyse.erreurs.expiree')
    const choix = requete.body?.choix
    if (!Array.isArray(choix) || choix.length > 2000) throw requeteInvalide()
    const propositions = new Map(etat.propositions.map((p) => [p.morceauId, p]))
    const bilan = { vinyles: 0, bpm: 0, doublons: 0 }

    await base.transaction(async (t) => {
      const p = await playlistModifiable(t, requete, true)
      for (const c of choix) {
        const prop = propositions.get(v.morceauId(c?.morceauId))
        if (!prop) continue
        const ligne = await t('playlist_morceaux').where({ playlist_id: p.id, morceau_id: prop.morceauId }).first()
        if (!ligne) continue // retiré de la playlist entre-temps
        const changements = {}
        if (c.bpm === true && prop.bpm) {
          if (ligne.bpm === null && prop.bpm.bpm !== null) changements.bpm = v.bpm(prop.bpm.bpm)
          if (ligne.tonalite === null && prop.bpm.tonalite !== null) changements.tonalite = v.tonalite(prop.bpm.tonalite)
          if (Object.keys(changements).length) {
            if (ligne.source_bpm === null) changements.source_bpm = 'getsongbpm'
            bilan.bpm += 1
          }
        }
        if (c.vinyle === true && prop.vinyle && !ligne.disque_id) {
          const vi = prop.vinyle
          const nouvelId = `${vi.disqueId}:${vi.position}`
          const occupe = await t('playlist_morceaux').where({ playlist_id: p.id, morceau_id: nouvelId }).first('rang')
          if (occupe) bilan.doublons += 1 // ce vinyle est déjà dans la playlist
          else {
            Object.assign(changements, {
              morceau_id: nouvelId,
              titre: coupe(vi.pisteTitre, 300),
              artiste: coupe(vi.artistes, 300),
              disque_id: vi.disqueId,
              disque_titre: coupe(vi.disqueTitre, 300),
              position_disque: coupe(vi.position, 20),
              annee: vi.annee,
              ...(ligne.label === null && vi.label ? { label: coupe(vi.label, 200) } : {}),
              ...(ligne.genre === null && vi.genre ? { genre: coupe(vi.genre, 100) } : {}),
            })
            bilan.vinyles += 1
          }
        }
        if (Object.keys(changements).length) await t('playlist_morceaux').where({ playlist_id: p.id, morceau_id: prop.morceauId }).update(changements)
      }
      await t('playlists').where({ id: p.id }).update({ modifiee_le: new Date() })
    })
    etat.etat = 'applique'
    etat.propositions = []
    const [playlist] = await lirePlaylists(base, { id: requete.params.id })
    return { playlist, bilan }
  })
}
