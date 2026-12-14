// =============================================================
// app.js — Assemble l'API : protections communes, puis les routes.
// =============================================================
import Fastify, { LogController } from 'fastify'
import cookie from '@fastify/cookie'
import limiteur from '@fastify/rate-limit'
import { ErreurApi } from './erreurs.js'
import { creerSecurite } from './securite.js'
import { creerPhotos } from './photos.js'
import { migrationsEnAttente } from './base.js'
import comptes from './routes/comptes.js'
import listes from './routes/listes.js'
import playlists from './routes/playlists.js'
import videos from './routes/videos.js'
import social from './routes/social.js'
import catalogue from './routes/catalogue.js'
import youtube from './routes/youtube.js'
import { creerClientYouTube } from './youtube/client.js'
import { creerYouTube } from './youtube/service.js'
import analyse from './routes/analyse.js'
import retours from './routes/retours.js'
import { creerBpm, creerClientBpm } from './bpm/client.js'
import { creerAnalyse } from './analyse/service.js'
import { creerClientDiscogs } from './discogs/client.js'
import { creerCatalogue } from './discogs/catalogue.js'

export async function creerApp({ config, base, journal = true, envoyerDiscogs, envoyerYouTube, envoyerBpm }) {
  const app = Fastify({
    trustProxy: config.proxys || false,
    bodyLimit: 1024 * 1024, // 1 Mo
    routerOptions: { maxParamLength: 200 },
    logController: new LogController({ disableRequestLogging: true }), // on écrit notre propre ligne, sans donnée personnelle
    logger: journal && { level: config.journal },
  })
  const securite = creerSecurite(config, base)
  const photos = creerPhotos(config.photos)

  await app.register(cookie)
  await app.register(limiteur, {
    max: config.limites.parMinute,
    timeWindow: '1 minute',
    allowList: (requete) => requete.url === `${config.prefixe}/sante`,
    errorResponseBuilder: () => new ErreurApi(429, 'erreurs.tropDeTentatives'),
  })

  app.decorateRequest('session', null)
  app.decorateRequest('utilisateur', null)

  // Avant chaque route : qui est-ce, et d'où vient la demande ?
  app.addHook('preParsing', async (requete) => {
    if (requete.url.startsWith(`${config.prefixe}/sante`)) return
    await securite.reconnaitre(requete)
    securite.controlerOrigine(requete)
  })

  app.addHook('onSend', async (_requete, reponse) => {
    reponse.header('x-content-type-options', 'nosniff')
    reponse.header('x-frame-options', 'DENY')
    reponse.header('referrer-policy', 'strict-origin-when-cross-origin')
    reponse.header('x-robots-tag', 'noindex, nofollow')
    // Données personnelles : jamais gardées par un cache (sauf règle de la route)
    if (!reponse.hasHeader('cache-control')) reponse.header('cache-control', 'no-store')
  })

  // Journal : méthode, route (sans identifiant), résultat, durée. Ni e-mail, ni adresse.
  app.addHook('onResponse', async (requete, reponse) => {
    if (requete.url.startsWith(`${config.prefixe}/sante`)) return
    requete.log.info({ methode: requete.method, route: requete.routeOptions?.url ?? '(inconnue)', statut: reponse.statusCode, ms: Math.round(reponse.elapsedTime) })
  })

  app.setErrorHandler((erreur, requete, reponse) => {
    if (erreur instanceof ErreurApi) return reponse.code(erreur.statut).send({ erreur: erreur.code })
    // Erreurs de Fastify : JSON illisible, corps trop gros, type inconnu…
    const statut = erreur.statusCode
    if (statut >= 400 && statut < 500) return reponse.code(statut).send({ erreur: statut === 413 ? 'erreurs.tropGros' : 'erreurs.requete' })
    // Imprévue : on note le genre d'erreur, sans la requête SQL (elle contient des valeurs).
    requete.log.error({ genre: erreur.code ?? erreur.name, route: requete.routeOptions?.url, pile: erreur.sql ? undefined : erreur.stack })
    return reponse.code(500).send({ erreur: 'erreurs.serveur' })
  })
  app.setNotFoundHandler((_requete, reponse) => reponse.code(404).send({ erreur: 'erreurs.introuvable' }))

  // Contrôle de santé : 200 seulement si la base répond et est à jour.
  let aJour = false
  app.get(`${config.prefixe}/sante`, async (_requete, reponse) => {
    try {
      if (!aJour) aJour = (await migrationsEnAttente(base)) === 0
      await base.raw('SELECT 1')
    } catch {
      return reponse.code(503).send({ etat: 'indisponible' })
    }
    return aJour ? { etat: 'ok' } : reponse.code(503).send({ etat: 'migrations en attente' })
  })

  // Catalogue Discogs (inactif sans clé : le catalogue répond alors 503)
  const clientDiscogs = creerClientDiscogs(config.discogs, envoyerDiscogs ? { envoyer: envoyerDiscogs } : {})
  const catalogueDiscogs = creerCatalogue({ base, client: clientDiscogs })

  // API YouTube (inactive sans clé). Le journal ne reçoit que la raison d'un refus.
  const clientYouTube = creerClientYouTube(config.youtube, {
    signaler: (raison) => app.log.warn({ youtube: raison }, 'YouTube a refusé ou n\'a pas répondu'),
    ...(envoyerYouTube ? { envoyer: envoyerYouTube } : {}),
  })
  const serviceYouTube = creerYouTube({ base, client: clientYouTube, reglages: config.youtube })

  // BPM et tonalité (GetSongBPM, inactif sans clé), puis l'analyse des playlists
  const clientBpm = creerClientBpm(config.getsongbpm, {
    signaler: (raison) => app.log.warn({ getsongbpm: raison }, 'GetSongBPM a refusé ou n\'a pas répondu'),
    ...(envoyerBpm ? { envoyer: envoyerBpm } : {}),
  })
  const bpm = creerBpm({ client: clientBpm, avecCache: catalogueDiscogs.avecCache })
  const serviceAnalyse = creerAnalyse({ catalogue: catalogueDiscogs, bpm })

  const outils = { config, base, securite, photos, catalogue: catalogueDiscogs, youtube: serviceYouTube, analyse: serviceAnalyse, bpm }
  for (const routes of [comptes, listes, playlists, videos, social, catalogue, youtube, analyse, retours]) {
    await app.register(routes, { prefix: config.prefixe, ...outils })
  }

  // Ménage : sessions expirées et données YouTube périmées, une fois par heure.
  const entretenirYouTube = () =>
    serviceYouTube
      .menage()
      .then(() => serviceYouTube.rafraichir())
      .catch((e) => app.log.error({ genre: e.code ?? e.name }, 'entretien YouTube'))
  // …et une fois peu après le démarrage (l'API peut redémarrer souvent)
  const premier = setTimeout(entretenirYouTube, 60 * 1000)
  premier.unref()
  const menage = setInterval(() => {
    base('sessions').where('expire_le', '<', new Date()).del().catch((e) => app.log.error({ genre: e.code ?? e.name }, 'ménage des sessions'))
    catalogueDiscogs.menage().catch((e) => app.log.error({ genre: e.code ?? e.name }, 'ménage du catalogue'))
    entretenirYouTube()
  }, 3600 * 1000)
  menage.unref()
  app.addHook('onClose', async () => {
    clearInterval(menage)
    clearTimeout(premier)
  })
  app.decorate('youtube', serviceYouTube) // utilisé par les tests

  return app
}
