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
| `src/routes/` | Comptes, listes, playlists, vidéos, social, catalogue (Discogs), YouTube, avis (`retours.js`) |
| `src/youtube/` | Recherche de vidéo, lecture d'une playlist, quota et revérification |
| `src/analyse/`, `src/bpm/` | « Analyser la playlist » : vinyles (Discogs), BPM et tonalité (GetSongBPM) |
| `src/texte.js` | Comparer des titres et des artistes venus de sources différentes |
| `src/discogs/` | Client Discogs (limite de 60 demandes par minute), conversion au format du site, copie des fiches (`catalogue_cache`) |
| `database/migrations/` | Modifications de la base, dans l'ordre |
| `tests/` | Tests automatiques |

## Changer la base

1. Créer `database/migrations/AAAAMMJJ_NNNN_description.cjs` (fonctions `up` et `down`).
2. **Ne jamais modifier une migration déjà fusionnée** dans `main`.
3. Rester compatible avec la version précédente de l'API : ajouter d'abord, supprimer dans une version suivante.
4. Pull Request. Après la fusion, le conteneur sauvegarde la base, puis applique la migration.

## Les avis (bouton « Avis » du site)

Les **membres** peuvent écrire depuis n'importe quelle page (`POST /api/retours`, refusé aux visiteurs). Chaque avis garde : le texte, le type (idée / problème / autre), le chemin de la page, la taille de la fenêtre, la langue, le membre, et si le membre l'a placé, un **repère épinglé** (position en % de la largeur de la page et en pixels depuis le haut, plus une description de l'élément touché). Ni adresse IP, ni e-mail.

Limites : 10 avis par membre et par quart d'heure (`LIMITE_RETOURS_MEMBRE`, compteur en mémoire) et 5 000 lignes au total. Les usernames de `RETOURS_SANS_LIMITE` (par défaut `carlito`, séparés par des virgules) n'ont aucune limite. Attention : l'exemption suit le **username** ; si ce membre le change, c'est à lui de la retrouver.

Pour les lire : `npm run retours` (les 30 derniers) ou `npm run retours -- 100`, lecture seule, sur la base désignée par `server/.env`. Supprimer un compte supprime ses avis ; ils font partie de l'export « Mes données ».

## Variables à ajouter dans Coolify

Toutes en **Runtime** seulement (jamais *Buildtime*).

| Variable | Rôle |
|---|---|
| `INVITATION_CODE` | Code demandé à l'inscription. Sans elle, les inscriptions sont fermées. |
| `DISCOGS_CONSUMER_KEY` + `DISCOGS_CONSUMER_SECRET` | Identifiants de l'application Moodio chez Discogs. Sans eux, le catalogue est indisponible (503). |
| `DISCOGS_TOKEN` | Autre possibilité : un jeton personnel Discogs, à la place de la clé et du secret. |
| `DISCOGS_ENABLED` | `false` coupe Discogs sans effacer les identifiants. |
| `DISCOGS_USER_AGENT` | Nom de l'application annoncé à Discogs (facultatif). |
| `YOUTUBE_API_KEY` | Clé de l'API YouTube Data v3. Sans elle : ni recherche de vidéo, ni import de playlist. |
| `YOUTUBE_ENABLED` | `false` coupe YouTube sans effacer la clé. |
| `GETSONGBPM_API_KEY` | Clé GetSongBPM (BPM et tonalité). Sans elle, l'analyse ne cherche que les vinyles. |
| `GETSONGBPM_ENABLED` | `false` coupe GetSongBPM sans effacer la clé. |

### Analyser la playlist : ce qu'il faut savoir
- Vinyles : recherche Discogs « artiste + piste », vinyles seulement. Les maxis et singles (12", 7", EP) passent avant les albums ; pour chaque disque, ses deux pressages les plus anciens. La piste doit figurer dans la fiche du disque : on ouvre jusqu'à 6 fiches, jusqu'à trouver le titre exact (un pressage promo n'a parfois que des remixes). « Teardrop (LP Version) » compte comme le titre exact. Réponses gardées sous `vinyle:v3:` (celles des anciennes règles expirent seules).
- L'analyse passe **en arrière-plan** : Discogs lui laisse au plus 40 demandes par minute, et les visiteurs passent toujours avant (`fond: true` dans `discogs/client.js`). L'import d'une collection Discogs suit la même règle.
- GetSongBPM : au plus 1 000 demandes par heure pour le site (`GETSONGBPM_PAR_HEURE`). Clé envoyée dans l'en-tête `X-API-KEY`. Réponses gardées 30 jours et partagées.
- **GetSongBPM exige un lien vers son site** : il est en bas de toutes les pages quand la clé est active, et à côté des résultats.
- Les propositions restent en mémoire du serveur (un redémarrage les efface : il suffit de relancer). Le serveur n'applique que SES propositions : le site dit seulement lesquelles il accepte.

### YouTube : ce qu'il faut savoir
- La clé reste sur le serveur (en-tête `x-goog-api-key`). La restreindre, dans la console Google, à l'API YouTube Data v3 et à l'adresse du serveur.
- **100 recherches par jour** pour tout le site (20 par membre), remises à zéro à minuit, heure de Californie. Une recherche n'a lieu que si aucune vidéo n'est connue ; le résultat est partagé.
- Les règles de YouTube limitent la conservation à **30 jours** : les recherches sont effacées, et les vidéos des playlists importées revérifiées au bout de 25 jours (vidéo disparue : le morceau reste, marqué « Vidéo retirée de YouTube »).
- Un refus de YouTube est noté dans le journal avec sa raison (ex. `API_KEY_IP_ADDRESS_BLOCKED` : mauvaise adresse dans les restrictions de la clé).
- La page `/confidentialite` (texte dans `src/i18n/locales`, clé `legal`) doit rester à jour.
- Pas encore vérifié : le statut « conçu pour les enfants » des vidéos, que les règles demandent de consulter (Moodio n'a ni publicité ni traceur).

### Discogs : ce qu'il faut savoir
- Discogs accepte environ **60 demandes par minute** : l'API les compte et fait patienter les suivantes. Un visiteur n'attend jamais plus de 20 s (« réessayez »). Un import, lui, tourne en arrière-plan et patiente.
- Chaque fiche lue est **gardée** dans `catalogue_cache`, déjà convertie : 7 jours pour les disques, artistes et labels, 1 jour pour les recherches. Si Discogs ne répond pas, l'ancienne copie est servie.
- Les **images ne sont jamais copiées** : on garde leur adresse, et le navigateur les affiche depuis Discogs.
- La mention **« Data provided by Discogs »** est affichée en bas de toutes les pages quand Discogs est actif.
- L'import ne lit que les listes **publiques** d'un compte Discogs (pas de connexion OAuth pour le moment).
- Accueil : `GET /catalogue/accueil` donne les disques Discogs des playlists publiques (playlist et profil publics), ouvert à tous.
