// =============================================================
// config.js — Réglages de l'API, lus dans les variables d'environnement.
//
// En production, elles sont dans Coolify. En développement, dans
// server/.env (ignoré par Git, modèle : server/.env.example).
// Un réglage manquant ou dangereux empêche l'API de démarrer : mieux vaut
// un refus clair qu'un site qui tourne avec une sécurité incomplète.
// =============================================================

import { fileURLToPath } from 'node:url'

const dossierVoisin = (chemin) => fileURLToPath(new URL(chemin, import.meta.url))
const vrai = (valeur) => String(valeur).toLowerCase() === 'true'

function nombre(env, nom, defaut) {
  const valeur = Number(env[nom] || defaut)
  if (!Number.isInteger(valeur) || valeur <= 0) throw new Error(`Variable ${nom} : nombre entier positif attendu`)
  return valeur
}

export function lireConfig(env = process.env) {
  const production = env.NODE_ENV === 'production'

  const obligatoires = ['MYSQL_HOST', 'MYSQL_DATABASE', 'MYSQL_USER', 'MYSQL_PASSWORD', 'SESSION_SECRET', 'CSRF_SECRET', 'PUBLIC_URL']
  const manquantes = obligatoires.filter((nom) => !env[nom])
  // On affiche le NOM des variables, jamais leur valeur.
  if (manquantes.length) throw new Error(`Variables manquantes : ${manquantes.join(', ')}`)
  for (const nom of ['SESSION_SECRET', 'CSRF_SECRET']) {
    if (env[nom].length < 32) throw new Error(`Variable ${nom} : 32 caractères minimum`)
  }
  if (env.SESSION_SECRET === env.CSRF_SECRET) throw new Error('SESSION_SECRET et CSRF_SECRET doivent être différents')

  const sameSite = (env.SESSION_COOKIE_SAME_SITE || 'lax').toLowerCase()
  if (!['lax', 'strict'].includes(sameSite)) throw new Error('SESSION_COOKIE_SAME_SITE : lax ou strict attendu')
  // Interdit de désactiver ces protections en production, même par erreur.
  const cookieSecurise = production ? true : vrai(env.SESSION_COOKIE_SECURE ?? 'false')
  if (production && env.SESSION_COOKIE_SECURE && !vrai(env.SESSION_COOKIE_SECURE)) throw new Error('SESSION_COOKIE_SECURE doit être true en production')

  return {
    production,
    // 0.0.0.0 : joignable par le proxy (dans un conteneur). En local : 127.0.0.1.
    hote: env.HOST || '0.0.0.0',
    port: nombre(env, 'PORT', 3000),
    prefixe: env.API_PREFIX || '/api',
    // Adresses autorisées à modifier des données (voir securite.js)
    origines: [...new Set([env.PUBLIC_URL, ...(env.CORS_ORIGIN || '').split(',')].map((o) => o.trim().replace(/\/$/, '')).filter(Boolean))],
    // Nombre de proxys devant l'API : sert à connaître la vraie adresse du visiteur.
    proxys: Number(env.TRUST_PROXY || 0),
    journal: env.LOG_LEVEL || 'info',
    mysql: {
      host: env.MYSQL_HOST,
      port: nombre(env, 'MYSQL_PORT', 3306),
      database: env.MYSQL_DATABASE,
      user: env.MYSQL_USER,
      password: env.MYSQL_PASSWORD,
      charset: env.MYSQL_CHARSET || 'utf8mb4',
      connexions: nombre(env, 'MYSQL_POOL_MAX', 5),
    },
    migrations: env.MIGRATIONS_DIR || dossierVoisin('../database/migrations'),
    session: {
      secret: env.SESSION_SECRET,
      secretCsrf: env.CSRF_SECRET,
      cookie: env.SESSION_COOKIE_NAME || 'moodio_session',
      securise: cookieSecurise,
      sameSite,
      duree: nombre(env, 'SESSION_TTL_SECONDS', 604800), // 7 jours
    },
    // Code demandé à l'inscription. ABSENT = inscriptions fermées.
    invitation: (env.INVITATION_CODE || '').trim(),
    photos: {
      dossier: env.UPLOADS_DIR || dossierVoisin('../../.local/photos'),
      // Le site envoie des photos de 256 × 256 (quelques dizaines de Ko).
      poidsMax: Math.min(nombre(env, 'UPLOAD_MAX_BYTES', 524288), 524288),
    },
    // Limites de tentatives (modifiables dans les tests)
    limites: {
      parMinute: nombre(env, 'LIMITE_PAR_MINUTE', 300),
      connexionParAdresse: nombre(env, 'LIMITE_CONNEXION_ADRESSE', 30),
      connexionParCompte: nombre(env, 'LIMITE_CONNEXION_COMPTE', 8),
      retoursParMembre: nombre(env, 'LIMITE_RETOURS_MEMBRE', 10), // avis par membre et par fenêtre de 15 minutes
      fenetreMs: nombre(env, 'LIMITE_FENETRE_SECONDES', 900) * 1000, // 15 minutes
    },
    // Usernames sans limite d'avis (séparés par des virgules)
    retoursSansLimite: (env.RETOURS_SANS_LIMITE ?? 'carlito').split(',').map((n) => n.trim().toLowerCase()).filter(Boolean),
    discogs: lireDiscogs(env),
    youtube: lireYouTube(env),
    getsongbpm: lireGetSongBpm(env),
  }
}

// GetSongBPM (BPM et tonalité) : FACULTATIF. GETSONGBPM_ENABLED=false le coupe.
function lireGetSongBpm(env) {
  const cle = (env.GETSONGBPM_API_KEY || '').trim()
  const coupe = String(env.GETSONGBPM_ENABLED ?? '').trim().toLowerCase() === 'false'
  return {
    actif: Boolean(cle) && !coupe,
    cle,
    adresse: (env.GETSONGBPM_API_URL || 'https://api.getsong.co').replace(/\/$/, ''),
    // Demandes par heure, pour tout le site (avec de la marge sur la limite annoncée)
    parHeure: nombre(env, 'GETSONGBPM_PAR_HEURE', 1000),
  }
}

// API YouTube : FACULTATIVE. Sans clé, pas de recherche de vidéo ni d'import.
// YOUTUBE_ENABLED=false la coupe sans effacer la clé.
function lireYouTube(env) {
  const cle = (env.YOUTUBE_API_KEY || '').trim()
  const coupe = String(env.YOUTUBE_ENABLED ?? '').trim().toLowerCase() === 'false'
  return {
    actif: Boolean(cle) && !coupe,
    cle,
    // Adresse de l'API (les tests la remplacent par un faux YouTube local)
    adresse: (env.YOUTUBE_API_URL || 'https://www.googleapis.com/youtube/v3').replace(/\/$/, ''),
    // Recherches par jour : le quota gratuit est de 100
    parJour: nombre(env, 'YOUTUBE_RECHERCHES_PAR_JOUR', 100),
    parMembre: nombre(env, 'YOUTUBE_RECHERCHES_PAR_MEMBRE', 20),
  }
}

// Catalogue Discogs : FACULTATIF. Sans identifiants, le catalogue est indisponible (503).
// Deux façons de s'identifier auprès de Discogs :
//   - la clé et le secret de l'application Moodio (DISCOGS_CONSUMER_KEY + _SECRET),
//     qui vont ensemble : un seul des deux est une erreur de saisie ;
//   - ou un jeton personnel (DISCOGS_TOKEN).
// DISCOGS_ENABLED=false coupe Discogs sans effacer les identifiants.
function lireDiscogs(env) {
  const cle = (env.DISCOGS_CONSUMER_KEY || '').trim()
  const secret = (env.DISCOGS_CONSUMER_SECRET || '').trim()
  const jeton = (env.DISCOGS_TOKEN || '').trim()
  if (Boolean(cle) !== Boolean(secret)) throw new Error('DISCOGS_CONSUMER_KEY et DISCOGS_CONSUMER_SECRET vont ensemble')
  const coupe = String(env.DISCOGS_ENABLED ?? '').trim().toLowerCase() === 'false'
  return {
    actif: Boolean(cle || jeton) && !coupe,
    cle,
    secret,
    jeton,
    // Adresse de l'API (les tests la remplacent par un faux Discogs local)
    adresse: (env.DISCOGS_API_URL || 'https://api.discogs.com').replace(/\/$/, ''),
    // Discogs demande un nom d'application, avec une adresse de contact
    agent: (env.DISCOGS_USER_AGENT || '').trim() || `Moodio/1.0 +${env.PUBLIC_URL}`,
    // Discogs : 60 demandes par minute avec une clé. On garde une marge.
    parMinute: nombre(env, 'DISCOGS_PAR_MINUTE', 55),
  }
}
