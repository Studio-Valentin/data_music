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
      fenetreMs: nombre(env, 'LIMITE_FENETRE_SECONDES', 900) * 1000, // 15 minutes
    },
  }
}
