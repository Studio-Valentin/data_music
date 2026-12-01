# API de Moodio

Node.js (Fastify), MySQL 8.4 (Knex). Toutes les routes sont sous `/api`.

## Développer sur le Mac

```bash
cd server
npm install              # une seule fois
cp .env.example .env     # réglages locaux (ignorés par Git)
npm run base             # installe (la 1re fois) et démarre MySQL dans .local/
npm run migrer           # crée ou met à jour les tables
npm run dev              # http://127.0.0.1:3000/api/sante
npm test                 # teste l'API sur une base séparée
bash scripts/base-locale.sh arreter
```

Ne jamais utiliser le tunnel vers la base de production pour développer.

## Organisation

| Dossier / fichier | Rôle |
|---|---|
| `src/config.js` | Réglages (variables d'environnement) ; refuse de démarrer s'ils sont incomplets |
| `src/app.js` | Protections communes, journal, erreurs, contrôle de santé |
| `src/securite.js` | Sessions, CSRF, limitation des tentatives |
| `src/regles/visibilite.js` | **Toutes** les règles public / privé |
| `src/validation.js` | Vérification de ce que le site envoie |
| `src/photos.js`, `src/motsDePasse.js` | Photos de profil ; empreintes Argon2id |
| `src/routes/` | Comptes, listes, playlists, vidéos |
| `database/migrations/` | Modifications de la base, dans l'ordre |
| `tests/` | Tests automatiques |

## Changer la base

1. Créer `database/migrations/AAAAMMJJ_NNNN_description.cjs` (fonctions `up` et `down`).
2. **Ne jamais modifier une migration déjà fusionnée** dans `main`.
3. Rester compatible avec la version précédente de l'API : ajouter d'abord, supprimer dans une version suivante.
4. Pull Request. Après la fusion, le conteneur sauvegarde la base, puis applique la migration.

## Variable à ajouter dans Coolify

`INVITATION_CODE` : code demandé à l'inscription. Sans elle, les inscriptions sont fermées.
