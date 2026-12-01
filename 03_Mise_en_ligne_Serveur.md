# Mise en ligne et serveur : Moodio

> Étape **4 bis** de la feuille de route : comment le site est mis en ligne, et ce qu'il ne faut pas toucher.
> Le serveur appartient à une tierce personne (le « propriétaire »), qui a donné son accord. D'autres services y tournent : **ils ne doivent pas être perturbés**.

**État :** le site, l'API et la base sont en ligne sur <https://moodio.edwrd.fr> (passe 2A), avec de vrais comptes sur invitation.

> 🔒 Les informations d'accès au serveur (adresse, identifiants, chemins) sont dans un document **hors de Git**. Ne pas les recopier ici, ni dans le code, ni dans une Pull Request.

## Petit lexique

| Terme | Explication simple |
|---|---|
| **VPS** | Un ordinateur loué chez un hébergeur, allumé en permanence et relié à Internet. |
| **Docker / conteneur** | Une « boîte » qui contient une application et tout ce dont elle a besoin, isolée des autres. |
| **Image** | Le modèle à partir duquel on démarre un conteneur. |
| **Coolify** | Le tableau de bord du serveur : il récupère le code sur GitHub, construit l'image et démarre le conteneur. |
| **Proxy** | Le portier du serveur : il reçoit les visiteurs, gère le HTTPS et les dirige vers le bon conteneur. |
| **API** | Le programme qui tourne sur le serveur : le site lui demande des données, elle vérifie les droits et répond. |
| **Migration** | Un petit fichier qui modifie la structure de la base (créer une table…), appliqué une seule fois. |
| **Pull Request** | Une proposition de modification sur GitHub, vérifiée avant d'être intégrée. |
| **SFTP / tunnel** | Deux usages limités de SSH : échanger des fichiers, ou joindre la base sans l'ouvrir sur Internet. |

---

## 1. Comment ça marche

```text
Mac (VS Code + Claude Code)
   | 1. push d'une branche
   v
GitHub
   | 2. Pull Request → vérification automatique
   | 3. fusion dans main
   v
Coolify → construit les images → démarre les conteneurs
   |
   v
Proxy (HTTPS) → https://moodio.edwrd.fr        → le site (nginx)
             → https://moodio.edwrd.fr/api    → l'API (Node.js) → MySQL 8.4
```

On développe **sur le Mac**. Mettre en ligne = fusionner dans `main`.

⚠️ Coolify n'attend pas la vérification GitHub : **ne jamais pousser directement sur `main`**. On passe par une Pull Request, et on fusionne quand elle est verte.

### Les fichiers

| Fichier | Rôle |
|---|---|
| [Dockerfile](Dockerfile) | Construit le site, puis le sert avec nginx, sans droits root, sur le port interne 8080 |
| [deploiement/nginx.conf](deploiement/nginx.conf) | Adresses React, cache, en-têtes de sécurité, contrôle de santé `/sante` |
| [deploiement/tester-conteneur.sh](deploiement/tester-conteneur.sh) | Vérifie que le conteneur du site répond comme prévu |
| [server/](server/README.md) | L'API : code, migrations, tests, [Dockerfile](server/Dockerfile) |
| `deploiement/phase2/` | Démarrage de l'API : sauvegarde, puis migrations (`migrate.cjs`). `coolify.py` : état et journaux depuis le Mac (jeton et identifiants dans `~/.config/moodio/`, hors de Git) |
| [deploiement/tester-api.sh](deploiement/tester-api.sh) | Vérifie l'image de l'API : migrations, sauvegarde, restauration |
| [.github/workflows/verification.yml](.github/workflows/verification.yml) | Vérification automatique sur GitHub ; ne déploie rien |
| [.dockerignore](.dockerignore) | Ce qui n'entre pas dans les images |

**À ne pas changer :** l'en-tête `Referrer-Policy: strict-origin-when-cross-origin`. Plus strict (`no-referrer`), il empêche le lecteur YouTube de démarrer (erreur 153).

---

## 2. Ne pas perturber l'existant

**Interdit dans le cadre de ce projet :**
- redémarrer ou reconfigurer le proxy ;
- mettre à jour Coolify, Docker ou le système ;
- lancer un nettoyage Docker (`prune`, « cleanup »), **y compris celui que Coolify propose par défaut quand on arrête une base** : toujours `docker_cleanup=false` ;
- publier un port sur Internet ;
- utiliser une autre base que celle de Moodio ;
- ouvrir ou modifier un autre projet.

**Ressources limitées :** le disque a peu de place libre. La contrôler avant d'activer l'API (au moins 4 Gio), et ne pas construire deux images en même temps.

## 3. Les accès

| Accès | Ce qu'il permet | Ce qu'il ne permet pas |
|---|---|---|
| **GitHub** | Tout le code ; déployer en fusionnant dans `main` | |
| **Coolify** | Membre limité au seul projet : variables, déploiements, journaux | Terminal du serveur, autres projets |
| **Jeton Coolify** | Les mêmes actions, depuis le Mac. À renouveler avant le **1ᵉʳ mars 2027** | Supprimer, administrer |
| **SSH (SFTP et tunnel)** | Échanger les fichiers du projet, joindre la base pour un diagnostic | Ouvrir un terminal, déployer |

**Règles :**
- la clé SSH privée et le jeton restent sur le Mac, hors du dépôt ;
- aucun secret par e-mail, messagerie ou assistant IA ;
- le tunnel mène à la base **de production** : jamais pour développer ou tester ;
- les secrets de l'API sont dans Coolify, jamais dans Git ni dans une variable `VITE_` (tout ce qui commence par `VITE_` est lisible dans le navigateur).

---

## 4. Contrôles après une mise en ligne

- [ ] Le site s'ouvre en HTTPS, sans avertissement.
- [ ] Recharger une adresse interne (ex. `/connexion`) ne donne pas d'erreur 404.
- [ ] Une vidéo YouTube se lance (ex. le disque *Discovery*).
- [ ] Essai sur un vrai iPhone : lecture, glisser-déposer avec la poignée ⠿.
- [ ] Les autres services du propriétaire répondent toujours.

## 5. En cas de problème

| Problème | Que faire |
|---|---|
| Le nouveau site a un défaut | Annuler la fusion sur GitHub (*Revert*) |
| Un autre service est gêné | Arrêter le site ou l'API dans Coolify, puis prévenir le propriétaire. **Ne pas arrêter la base** |
| La vérification GitHub est rouge | Ouvrir le détail : l'étape en échec est indiquée. Ne pas fusionner |
| « 502 » ou « no available server » | Lire les journaux du conteneur et son état de santé dans Coolify |
| Pas de HTTPS | Prévenir le propriétaire, **sans redémarrer le proxy** |
| YouTube affiche « erreur 153 » | Un en-tête `Referrer-Policy` plus strict est ajouté quelque part |
| Une fusion ne met pas le site à jour | GitHub → Settings → Webhooks → *Recent deliveries*. « An exception occurred » : Coolify, occupé par une construction, n'a pas répondu en 10 secondes. Attendre la fin, puis *Redeliver* |

**À savoir :** les données du mode démo sont rangées dans le navigateur, par adresse. Elles ne suivent ni de `localhost` vers le site, ni de la démo vers les vrais comptes.

---

## 6. Passe 2 : API et base de données

**2A (en ligne) :** vrais comptes **sur invitation**, collection, wantlist, playlists, photos, vidéos proposées. Le catalogue reste celui de la démo.
**2B (quand les clés seront disponibles) :** e-mails (mot de passe oublié), Discogs, YouTube, connexion Google.

- **Public / privé :** MySQL n'a pas de règles d'accès par ligne. Ces règles sont donc dans l'API, regroupées et testées.
- **Sauvegardes :** quotidiennes, mais **sur le même serveur**. Avant d'ouvrir au-delà de quelques invités, il faut une copie hors du serveur, et une restauration testée depuis cette copie.
- **RGPD :** de vrais comptes signifient des données personnelles chez le propriétaire. Les rôles (éditeur, hébergeur) et les mentions légales sont à formaliser avant l'ouverture.

---

### Activer la passe 2, dans cet ordre

1. **Contrôler le disque** (au moins 4 Gio libres) et faire une sauvegarde manuelle de la base.
2. **Coolify :** ajouter `INVITATION_CODE` à l'API (*Runtime* seulement). Limiter la reconstruction du site à ses propres fichiers.
3. **Fusionner la Pull Request « api »**, déployer l'API à la main, vérifier que `/api/sante` répond `{"etat":"ok"}` (et non la page du site), mesurer la RAM et le disque. Puis activer Auto Deploy sur l'API.
4. **Fusionner la Pull Request « site »** : le site utilise alors les vrais comptes. ⚠️ Pas avant l'étape 3 : sans API, personne ne peut se connecter.
5. Essayer une inscription, un redéploiement (rien ne doit être perdu), puis un iPhone.

**Revenir en arrière :** *Revert* de la Pull Request « site » → le site repasse en démo. La base n'est pas touchée.

**Mot de passe oublié :** pas encore possible sans e-mails. À prévoir avant d'inviter beaucoup de monde.

---

## 7. Sources

- [Coolify : rôles et permissions](https://coolify.io/docs/core/team/roles-and-permissions)
- [Coolify : sauvegardes](https://coolify.io/docs/databases/backups)
- [Knex : migrations](https://knexjs.org/guide/migrations.html)
- [YouTube : erreur 153](https://simonwillison.net/2025/Dec/1/youtube-embed-153-error/)
