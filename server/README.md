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
| `src/routes/` | Comptes, listes, playlists, vidéos, social, catalogue (Discogs) |
| `src/discogs/` | Client Discogs (limite de 60 demandes par minute), conversion au format du site, copie des fiches (`catalogue_cache`) |
| `database/migrations/` | Modifications de la base, dans l'ordre |
| `tests/` | Tests automatiques |

## Changer la base

1. Créer `database/migrations/AAAAMMJJ_NNNN_description.cjs` (fonctions `up` et `down`).
2. **Ne jamais modifier une migration déjà fusionnée** dans `main`.
3. Rester compatible avec la version précédente de l'API : ajouter d'abord, supprimer dans une version suivante.
4. Pull Request. Après la fusion, le conteneur sauvegarde la base, puis applique la migration.

## Variables à ajouter dans Coolify

Toutes en **Runtime** seulement (jamais *Buildtime*).

| Variable | Rôle |
|---|---|
| `INVITATION_CODE` | Code demandé à l'inscription. Sans elle, les inscriptions sont fermées. |
| `DISCOGS_CONSUMER_KEY` + `DISCOGS_CONSUMER_SECRET` | Identifiants de l'application Moodio chez Discogs. Sans eux, le catalogue reste celui de la démo. |
| `DISCOGS_TOKEN` | Autre possibilité : un jeton personnel Discogs, à la place de la clé et du secret. |
| `DISCOGS_ENABLED` | `false` coupe Discogs sans effacer les identifiants. |
| `DISCOGS_USER_AGENT` | Nom de l'application annoncé à Discogs (facultatif). |

### Discogs : ce qu'il faut savoir
- Discogs accepte environ **60 demandes par minute** : l'API les compte et fait patienter les suivantes. Un visiteur n'attend jamais plus de 20 s (« réessayez »). Un import, lui, tourne en arrière-plan et patiente.
- Chaque fiche lue est **gardée** dans `catalogue_cache`, déjà convertie : 7 jours pour les disques, artistes et labels, 1 jour pour les recherches. Si Discogs ne répond pas, l'ancienne copie est servie.
- Les **images ne sont jamais copiées** : on garde leur adresse, et le navigateur les affiche depuis Discogs.
- La mention **« Data provided by Discogs »** est affichée en bas de toutes les pages quand Discogs est actif.
- L'import ne lit que les listes **publiques** d'un compte Discogs (pas de connexion OAuth pour le moment).
- Les disques de démo (identifiants en mots) restent lisibles : ceux de Discogs ont un identifiant numérique.
