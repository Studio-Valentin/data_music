// =============================================================
// catalogue.js — Le catalogue Discogs, et l'import d'une collection Discogs.
//
// Lecture (ouverte à tous, même aux visiteurs) :
//   GET /catalogue/etat                  → { discogs, bpm } (true | false)
//   GET /catalogue/accueil               → disques des playlists publiques
//   GET /catalogue/recherche?q=          → disques (vinyles)
//   GET /catalogue/suggestions?q=        → artistes, labels, disques
//   GET /catalogue/disques/:id           → fiche complète
//   GET /catalogue/resumes?ids=1,2,3     → résumés (collections, playlists)
//   GET /catalogue/artistes/:id (+ /disques), /catalogue/labels/:id (+ /disques)
//
// Import (membres) : la collection et / ou la wantlist PUBLIQUES d'un compte
// Discogs. Une grosse collection demande plusieurs dizaines de pages à
// Discogs : l'import tourne en arrière-plan, et le site suit son avancement.
//   POST /discogs/import   { utilisateur: 'pseudo-discogs', listes: ['collection', 'wantlist'] }
//   GET  /discogs/import   → { etat: 'en_cours' | 'fini' | 'erreur', … }
// =============================================================
import { ErreurApi, introuvable, requeteInvalide } from '../erreurs.js'
import { lireListes } from './listes.js'

const MAX_PAR_LISTE = 20000 // comme pour un ajout à la main (voir listes.js)
const PAGES_MAX = 50 // 50 pages de 100 : 5 000 disques par liste et par import
const LISTES = ['collection', 'wantlist']
const ACCUEIL_MAX = 120 // disques au plus dans le catalogue de l'accueil

const idDiscogs = (valeur) => {
  if (typeof valeur !== 'string' || !/^\d{1,12}$/.test(valeur)) throw introuvable()
  return valeur
}
const recherche = (valeur) => {
  const q = String(valeur ?? '').trim().replace(/\s+/g, ' ')
  if (q.length > 100) throw requeteInvalide()
  return q
}

export default async function catalogue(app, { base, catalogue: cat, securite, bpm }) {
  // Les fiches publiques peuvent rester un peu en cache dans le navigateur
  const publique = (reponse, secondes = 300) => reponse.header('cache-control', `public, max-age=${secondes}`)
  const verifierActif = () => {
    if (!cat.actif) throw new ErreurApi(503, 'catalogue.erreurs.indisponible')
  }

  // bpm : GetSongBPM actif (le site affiche alors le lien demandé par GetSongBPM)
  app.get('/catalogue/etat', async () => ({ discogs: cat.actif, bpm: Boolean(bpm?.actif) }))

  // ---------- Catalogue de l'accueil (« Explorer le catalogue ») ----------
  // Ouvert à tous, connecté ou non. Ce sont les disques DISCOGS des morceaux
  // des playlists que leurs auteurs montrent à tout le monde : même règle
  // que les « playlists publiques du moment » (playlist publique, profil
  // public, username choisi). Les disques les plus récemment ajoutés d'abord.
  // Un morceau sans disque, ou venu d'ailleurs que Discogs, est ignoré.
  app.get('/catalogue/accueil', async (requete, reponse) => {
    verifierActif()
    const ids = (
      await base('playlist_morceaux as m')
        .join('playlists as p', 'p.id', 'm.playlist_id')
        .join('utilisateurs as u', 'u.id', 'p.proprietaire_id')
        .where({ 'p.est_publique': true, 'u.est_public': true })
        .whereNotNull('u.username')
        .whereRaw("m.disque_id REGEXP '^[0-9]{1,12}$'")
        .groupBy('m.disque_id')
        .orderByRaw('MAX(m.ajoute_le) DESC')
        .limit(ACCUEIL_MAX)
        .select('m.disque_id')
    ).map((l) => l.disque_id)
    if (!ids.length) return []
    const disques = await cat.resumes(ids)
    // Les fiches jamais lues arrivent au fil des visites (cat.resumes en
    // demande quelques-unes à chaque fois) : on les complète aussi en
    // arrière-plan, pour que l'accueil soit vite entier.
    if (disques.length < ids.length) completerEnFond(ids)
    publique(reponse, 60)
    return disques
  })

  // Une seule tâche d'arrière-plan à la fois ; elle passe après les visiteurs
  // (option fond du client Discogs) et s'arrête à la première erreur.
  let completion = null
  function completerEnFond(ids) {
    if (completion) return
    completion = (async () => {
      const connus = new Set((await base('catalogue_cache').whereIn('cle', ids.map((id) => `resume:${id}`)).select('cle')).map((l) => l.cle.slice('resume:'.length)))
      for (const id of ids.filter((x) => !connus.has(x))) await cat.disque(id, { fond: true })
    })()
      .catch((e) => app.log.warn({ genre: e.code ?? e.name }, 'catalogue de l’accueil'))
      .finally(() => {
        completion = null
      })
  }

  app.get('/catalogue/recherche', async (requete, reponse) => {
    verifierActif()
    const q = recherche(requete.query.q)
    if (q.length < 2) return []
    publique(reponse)
    return cat.recherche(q)
  })

  app.get('/catalogue/suggestions', async (requete, reponse) => {
    verifierActif()
    const q = recherche(requete.query.q)
    if (q.length < 2) return []
    publique(reponse)
    return cat.suggestions(q)
  })

  app.get('/catalogue/disques/:id', async (requete, reponse) => {
    verifierActif()
    const disque = await cat.disque(idDiscogs(requete.params.id))
    if (!disque) throw introuvable('disque.introuvable')
    publique(reponse)
    return disque
  })

  app.get('/catalogue/resumes', async (requete) => {
    verifierActif()
    const ids = [...new Set(String(requete.query.ids ?? '').split(',').filter(Boolean))]
    if (ids.length > 500 || ids.some((id) => !/^\d{1,12}$/.test(id))) throw requeteInvalide()
    return ids.length ? cat.resumes(ids) : []
  })

  for (const [type, chemin] of [['artiste', 'artistes'], ['label', 'labels']]) {
    app.get(`/catalogue/${chemin}/:id`, async (requete, reponse) => {
      verifierActif()
      const fiche = await cat.entite(type, idDiscogs(requete.params.id))
      if (!fiche) throw introuvable(`${type}.introuvable`)
      publique(reponse)
      return fiche
    })
    app.get(`/catalogue/${chemin}/:id/disques`, async (requete, reponse) => {
      verifierActif()
      const disques = await cat.discographie(type, idDiscogs(requete.params.id))
      if (!disques) throw introuvable(`${type}.introuvable`)
      publique(reponse)
      return disques
    })
  }

  // ---------- Import d'une collection Discogs ----------
  // Un import à la fois par membre ; l'état est gardé en mémoire (il n'a
  // d'intérêt que pendant quelques minutes).
  const imports = new Map() // utilisateurId → état

  async function importer(utilisateurId, pseudo, listes, etat) {
    for (const liste of listes) {
      const chemin = liste === 'collection' ? `/users/${pseudo}/collection/folders/0/releases` : `/users/${pseudo}/wants`
      const bilan = { trouves: 0, ajoutes: 0 }
      etat.bilan[liste] = bilan
      for (let page = 1; page <= PAGES_MAX; page++) {
        const r = await cat.client.obtenir(chemin, { page, per_page: 100 }, { fond: true })
        if (!r) throw new ErreurApi(404, 'discogs.erreurs.utilisateur')
        const elements = (liste === 'collection' ? r.releases : r.wants) ?? []
        const resumes = elements.filter((e) => e.basic_information?.id).map((e) => ({ resume: cat.versResume(e.basic_information), note: e.rating }))
        await cat.memoriserResumes(resumes.map((x) => x.resume))
        bilan.trouves += resumes.length
        bilan.ajoutes += await ajouterAuxListes(utilisateurId, liste, resumes)
        etat.pages++
        if (page >= (r.pagination?.pages ?? 1)) break
      }
    }
  }

  // Ajoute sans doublon ; garde une note déjà donnée dans Moodio.
  async function ajouterAuxListes(utilisateur_id, liste, resumes) {
    if (!resumes.length) return 0
    return base.transaction(async (t) => {
      const { total } = await t('listes_disques').where({ utilisateur_id, liste }).count({ total: '*' }).first()
      const presents = new Set(
        (await t('listes_disques').where({ utilisateur_id, liste }).whereIn('disque_id', resumes.map((x) => x.resume.id)).select('disque_id')).map((l) => l.disque_id),
      )
      const nouveaux = resumes.filter((x) => !presents.has(x.resume.id)).slice(0, Math.max(0, MAX_PAR_LISTE - total))
      const maintenant = new Date()
      const lignes = [...new Map(nouveaux.map((x) => [x.resume.id, x])).values()].map((x) => ({
        utilisateur_id,
        liste,
        disque_id: x.resume.id,
        note: liste === 'collection' && x.note >= 1 && x.note <= 5 ? x.note : null,
        ajoute_le: maintenant,
      }))
      if (lignes.length) await t('listes_disques').insert(lignes).onConflict().ignore()
      return lignes.length
    })
  }

  app.post('/discogs/import', { preHandler: securite.exigerMembre }, async (requete, reponse) => {
    verifierActif()
    const id = requete.utilisateur.id
    // Pseudo Discogs : lettres, chiffres, point, tiret, tiret bas
    const pseudo = String(requete.body?.utilisateur ?? '').trim()
    if (!/^[A-Za-z0-9._-]{1,64}$/.test(pseudo)) throw requeteInvalide('discogs.erreurs.pseudo')
    const listes = requete.body?.listes
    if (!Array.isArray(listes) || !listes.length || listes.some((l) => !LISTES.includes(l))) throw requeteInvalide()
    if (imports.get(id)?.etat === 'en_cours') throw new ErreurApi(409, 'discogs.erreurs.enCours')

    const etat = { etat: 'en_cours', pseudo, pages: 0, bilan: {}, debut: Date.now() }
    imports.set(id, etat)
    importer(id, pseudo, [...new Set(listes)], etat)
      .then(() => Object.assign(etat, { etat: 'fini' }))
      .catch((e) => {
        Object.assign(etat, { etat: 'erreur', erreur: e instanceof ErreurApi ? e.code : 'erreurs.serveur' })
        if (!(e instanceof ErreurApi)) requete.log.error({ genre: e.code ?? e.name }, 'import Discogs')
      })
    reponse.code(202)
    return etat
  })

  app.get('/discogs/import', { preHandler: securite.exigerMembre }, async (requete) => {
    const etat = imports.get(requete.utilisateur.id)
    if (!etat) return { etat: 'aucun' }
    // Fini : on joint les listes à jour, pour que le site les affiche tout de suite
    return etat.etat === 'fini' ? { ...etat, listes: await lireListes(base, requete.utilisateur.id) } : etat
  })
}
