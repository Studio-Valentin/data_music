# Mise en ligne et serveur : Data Music

> Étape **4 bis** de la feuille de route. Ce document explique comment mettre le site en ligne sur le VPS OVH, **qui fait quoi**, et ce qu'il ne faut pas toucher.
> Le serveur appartient à une tierce personne (le « propriétaire »), qui a donné son accord. D'autres services y tournent : **ils ne doivent pas être perturbés**.

**État :** les fichiers sont prêts dans le dépôt. Rien n'est encore installé sur le serveur.

> ⚠️ Les informations sur Coolify viennent de sa documentation en ligne, pas d'un essai sur ce serveur. Les menus peuvent différer selon la version installée.

## Petit lexique

| Terme | Explication simple |
|---|---|
| **VPS** | Un ordinateur loué chez un hébergeur (ici OVHcloud), allumé en permanence et relié à Internet. |
| **Docker / conteneur** | Une « boîte » qui contient une application et tout ce dont elle a besoin, isolée des autres. |
| **Image** | Le modèle à partir duquel on démarre un conteneur. |
| **Coolify** | Le tableau de bord du serveur : il récupère le code sur GitHub, construit l'image et démarre le conteneur. |
| **Proxy** | Le portier du serveur : il reçoit les visiteurs, gère le HTTPS et les dirige vers le bon conteneur. |
| **DNS** | L'annuaire d'Internet : il associe `datamusic.edwrd.fr` à l'adresse du serveur. |
| **Pull Request** | Une proposition de modification sur GitHub, vérifiée avant d'être intégrée. |
| **SSH** | Une connexion sécurisée pour taper des commandes sur un ordinateur distant. |

---

## 1. Comment ça marche

```text
Mac (VS Code + Claude Code)
   | 1. push d'une branche
   v
GitHub
   | 2. Pull Request → vérification automatique (code, image Docker, conteneur)
   | 3. fusion dans main
   v
Coolify (sur le VPS) → construit l'image → démarre le conteneur
   |
   v
Proxy (HTTPS) → https://datamusic.edwrd.fr
```

On continue à développer **sur le Mac**, comme avant. Mettre en ligne = fusionner dans `main`.

**Deux passes :**
- **Passe 1 (maintenant) :** la démo en ligne, protégée par un mot de passe. Le fonctionnement reste celui de la démo : chaque visiteur a ses propres données, dans son navigateur.
- **Passe 2 (plus tard) :** un vrai serveur d'application et une base de données (section 8).

### Les fichiers

| Fichier | Rôle |
|---|---|
| [Dockerfile](Dockerfile) | Construit le site, puis le sert avec nginx, sans droits root, sur le port interne 8080 |
| [deploiement/nginx.conf](deploiement/nginx.conf) | Adresses React, cache, en-têtes de sécurité, contrôle de santé `/sante` |
| [deploiement/tester-conteneur.sh](deploiement/tester-conteneur.sh) | Vérifie que le conteneur répond comme prévu |
| [.github/workflows/verification.yml](.github/workflows/verification.yml) | Vérification automatique sur GitHub ; ne déploie rien |
| [.dockerignore](.dockerignore) | Ce qui n'entre pas dans l'image |

**À ne pas changer :** l'en-tête `Referrer-Policy: strict-origin-when-cross-origin`. Plus strict (`no-referrer`), il empêche le lecteur YouTube de démarrer (erreur 153).

---

## 2. Ne pas perturber l'existant

Services à préserver : **n8n, MySQL 8.0, Code Server** (`dev.edwrd.fr`) et tout autre projet.

**Interdit dans le cadre de ce projet :**
- redémarrer ou reconfigurer le proxy ;
- mettre à jour Coolify, Docker ou Ubuntu ;
- lancer un nettoyage Docker (`prune`, « cleanup ») ;
- publier un port sur le serveur ;
- utiliser le MySQL 8.0 existant ;
- ouvrir ou modifier un autre projet dans Coolify.

**Limites du conteneur (proposition, non mesurée) :** 128 Mo de RAM et 0,5 CPU. La construction de l'image consomme davantage, pendant un temps court : une seule à la fois.

---

## 3. Trois choix à connaître

### 3.1 Pas d'équipe Coolify dédiée
Par défaut, un serveur appartient à **une seule équipe** Coolify ; les autres ne le voient pas. Déclarer le même VPS dans une 2e équipe risque de lancer **un second proxy**, en conflit avec le premier. **À ne pas faire.**

| Option | Description | Avis |
|---|---|---|
| **A** | Membre de l'équipe existante, droits limités au projet « Data Music » (niveau *Write*) | **Préférée**, si la version installée la propose (à vérifier) |
| **B** | Le propriétaire configure le projet une fois. Le collaborateur est *Member*, en lecture, et déploie par GitHub | Simple et sûre |
| **C** | Le collaborateur est *Admin* | Dernier recours : terminal web et accès aux autres services de l'équipe. Double authentification obligatoire |

### 3.2 SSH : utile, mais pas pour déployer
- **Déployer par SSH : non.** Pas d'historique, pas de retour arrière, et deux versions du site en parallèle.
- **Passe 1 :** SSH n'est pas nécessaire.
- **Passe 2 :** utile pour un diagnostic, ou pour un **tunnel** vers la base de données (un passage sécurisé, sans ouvrir la base sur Internet).

**Règles pour le compte SSH :**
- un utilisateur **dédié**, et non le compte `dev`, qui verrait les autres projets ;
- une clé ed25519, pas de mot de passe ;
- pas de `sudo`, **ni de groupe `docker`** (il donne l'équivalent des droits root).

Créer la clé sur le Mac (la passe 2 venue) :
```bash
ssh-keygen -t ed25519 -f ~/.ssh/datamusic -C "datamusic"
```
On ne transmet que `~/.ssh/datamusic.pub`. Le fichier sans `.pub` est la clé **privée** : elle ne quitte jamais le Mac.

Clé limitée à un tunnel (à tester ; suppose que la base écoute sur `127.0.0.1:PORT` du serveur) :
```text
restrict,port-forwarding,permitopen="127.0.0.1:PORT" ssh-ed25519 CLE_PUBLIQUE
```

### 3.3 Pas de dossier `/home/dev/datamusic`
Coolify récupère lui-même le code depuis GitHub. Ce dossier serait une seconde copie, vite différente du site en ligne.

---

## 4. Ce que le propriétaire doit fournir

| # | Information | Réponse |
|---|---|---|
| 1 | URL du tableau de bord Coolify, joignable en HTTPS depuis Internet (nécessaire pour que GitHub prévienne Coolify) | À vérifier |
| 2 | Option d'accès : A, B ou C (3.1) | À décider |
| 3 | Proxy : Traefik ou Caddy | À vérifier |
| 4 | HTTPS automatique actif | À vérifier |
| 5 | DNS : enregistrement pour `datamusic`, ou joker `*.edwrd.fr` | À vérifier |
| 6 | CPU, RAM, disque : total et libre | À vérifier |
| 7 | Plafonds à respecter | À décider |
| 8 | Sauvegardes : existant, destination hors du VPS, durée | À vérifier |
| 9 | Passe 2 : envoi d'e-mails (SMTP) | À vérifier |
| 10 | Passe 2 : compte SSH dédié | À créer |

Commandes en lecture seule, pour le propriétaire (lignes 3, 5 et 6 ; `docker` peut demander `sudo`) :
```bash
nproc; free -h; df -h /
docker ps --format '{{.Names}}\t{{.Image}}\t{{.Status}}'
docker stats --no-stream
dig +short datamusic.edwrd.fr
```

**À ne jamais transmettre :** mot de passe root, clés SSH privées, accès OVH, n8n ou MySQL 8.0, fichiers `.env` d'autres projets. Aucun secret par e-mail, messagerie ou assistant IA.

**Version de Coolify :** la 4.3.23 n'est pas la plus récente (le journal officiel mentionne au moins la 4.7.6, avec des correctifs de sécurité). La mise à jour touche tout le serveur : **le propriétaire seul** en décide, après sauvegarde. Elle n'est pas nécessaire pour la passe 1.

### Message prêt à envoyer

> Bonjour,
>
> Le site Data Music est prêt à être installé sur ton VPS, à l'adresse datamusic.edwrd.fr. Pour cette première étape, c'est un simple site dans un seul conteneur : pas de base de données, aucun port ouvert, rien à changer sur tes autres services.
>
> Il me faudrait :
> 1. l'URL de Coolify, et son proxy (Traefik ou Caddy) ;
> 2. le DNS : est-ce que *.edwrd.fr pointe déjà vers le VPS ? Sinon, un enregistrement A pour datamusic ;
> 3. la RAM, le CPU et le disque disponibles, et les limites que tu veux fixer ;
> 4. un accès Coolify limité au projet « Data Music ». Je propose de ne pas créer d'équipe dédiée : elle ne verrait pas le serveur, et l'y ajouter une 2e fois risquerait de créer un second proxy. Si ta version ne permet pas de limiter mes droits à un projet, tu peux faire la configuration toi-même (9 étapes), et je déploierai ensuite par GitHub ;
> 5. tes sauvegardes actuelles, pour préparer la suite (base MySQL 8.4 dédiée).
>
> Ne m'envoie aucun mot de passe ni clé : une invitation Coolify suffit. Le détail est dans le document joint.
>
> Merci !

---

## 5. Installation (passe 1)

**Avant tout,** côté GitHub (Studio-Valentin) :
1. Pousser la branche `mise-en-ligne` et ouvrir une Pull Request vers `main`.
2. Attendre la coche verte de « Vérification ». **Ne pas fusionner si elle est rouge.**
3. Fusionner.

**Ensuite, dans Coolify** (propriétaire, ou collaborateur selon l'option choisie) :
1. **Relever l'état initial :** la liste des conteneurs ; vérifier que n8n, Code Server et les autres sites répondent.
2. **DNS :** sans joker, créer un enregistrement A `datamusic.edwrd.fr` vers l'IPv4 du VPS.
3. **GitHub App :** la créer dans Coolify (*Sources*). Studio-Valentin l'installe côté GitHub, sur **le dépôt `data_music` uniquement**.
4. **Projet :** « Data Music », environnement `production`.
5. **Ressource :** *Private Repository (with GitHub App)* → `data_music`, branche `main`, construction par *Dockerfile*, port exposé **8080**, aucun port publié.
6. **Domaine :** `https://datamusic.edwrd.fr`.
7. **Limites** de CPU et de RAM (section 4, ligne 7).
8. **Mot de passe :** *General > Security > Authentication > HTTP Basic Authentication*. Le choisir long, et différent du compte de démo.
9. **Déploiement automatique** activé sur `main`, puis premier *Deploy*.

## 6. Contrôles après installation

- [ ] Le site s'ouvre en HTTPS, sans avertissement.
- [ ] Le mot de passe est demandé.
- [ ] Recharger une adresse interne (ex. `/connexion`) ne donne pas d'erreur 404.
- [ ] Une vidéo YouTube se lance (ex. le disque *Discovery*).
- [ ] Essai sur un vrai iPhone : lecture, glisser-déposer avec la poignée ⠿.
- [ ] Une fusion dans `main` met le site à jour.
- [ ] n8n, Code Server et les autres sites répondent comme à l'étape 1.

## 7. En cas de problème

| Problème | Que faire |
|---|---|
| Le nouveau site a un défaut | Redéployer la version précédente depuis Coolify, ou annuler la fusion sur GitHub (*Revert*) |
| Un autre service est gêné | **Arrêter** la ressource Data Music dans Coolify (aucune donnée perdue en passe 1), puis prévenir le propriétaire |
| La vérification GitHub est rouge | Ouvrir le détail : l'étape en échec est indiquée. Ne pas fusionner |
| « 502 » ou « no available server » | Vérifier le port exposé (8080) et l'état de santé du conteneur |
| Pas de HTTPS | Vérifier le DNS et le proxy, **sans le redémarrer** : prévenir le propriétaire |
| YouTube affiche « erreur 153 » | Un en-tête `Referrer-Policy` plus strict est ajouté par le proxy |
| Une fusion ne met pas le site à jour | Vérifier que GitHub joint Coolify (GitHub App → *Advanced* → *Recent deliveries*) |

**À savoir :** les données enregistrées sur `localhost` ne suivent pas. Le navigateur les range par adresse : sur `datamusic.edwrd.fr`, on repart du compte de démo.

---

## 8. Passe 2 : serveur d'application et base de données

- **API Node.js** dans un dossier `server/` du même dépôt, servie sous `datamusic.edwrd.fr/api`, dans un conteneur séparé.
- **MySQL 8.4 LTS dédiée :** conteneur à part, sans port public, encodage `utf8mb4`, utilisateur applicatif (pas root). Mémoire : 1 Go (proposition, selon la RAM libre).
  - Pourquoi pas le MySQL 8.0 existant : Oracle ne le maintient plus depuis avril 2026, et le partager lierait les projets.
- **Public / privé :** MySQL n'a pas de règles d'accès par ligne (contrairement à Postgres / Supabase). Ces règles seront donc **dans l'API**, et testées.
- **Comptes :** mots de passe hachés (Argon2), session dans un cookie protégé (HttpOnly), tentatives limitées ; puis Google et Apple ; e-mails par SMTP.
- **Photos de profil** sur un volume sauvegardé.
- **Discogs et YouTube** appelés par l'API ; les clés sont dans les variables d'environnement de Coolify, jamais dans Git.
- **Sauvegardes** planifiées dans Coolify (`MYSQL_DATABASE` doit être défini), copiées hors du VPS. **Restauration testée** dans une base jetable, sans restaurer les utilisateurs MySQL (cela peut remplacer les mots de passe).
- **RGPD :** de vrais comptes signifient des données personnelles chez le propriétaire. Les rôles (éditeur, hébergeur) sont à formaliser avant l'ouverture.

**Dans le code :** l'essentiel se passe dans `src/services/`. Quelques écrans changent aussi, car deux fonctions répondent aujourd'hui immédiatement :
- `utilisateurCourant()` → `AuthContext.jsx` et `RouteProtegee.jsx` devront attendre la réponse du serveur ;
- `profilPublicDe()` → `Playlist.jsx`.

De plus, le cache des vidéos deviendra commun : « Proposer une vidéo » et le retrait d'une vidéo en erreur ne devront plus modifier librement ce que voient les autres.

---

## 9. Sources

- [Coolify : rôles et permissions](https://coolify.io/docs/core/team/roles-and-permissions)
- [Coolify : accès d'un membre](https://coolify.io/docs/core/team/members/set-member-access)
- [Coolify : un serveur par équipe (discussion)](https://github.com/coollabsio/coolify/discussions/1820)
- [Coolify : partage de serveur (demande d'évolution, état non vérifié)](https://github.com/coollabsio/coolify/pull/11491)
- [Coolify : GitHub App](https://coolify.io/docs/applications/sources/github/app)
- [Coolify : authentification HTTP](https://coolify.io/docs/core/networking/proxy/traefik/basic-auth)
- [Coolify : sauvegardes](https://coolify.io/docs/databases/backups) et [restauration](https://coolify.io/docs/databases/restore)
- [Coolify : journal des versions](https://coolify.io/changelog)
- [MySQL 8.0 : notes de version et fin de vie](https://dev.mysql.com/doc/relnotes/mysql/8.0/en/index.html)
- [Docker : le groupe docker équivaut à root](https://docs.docker.com/engine/install/linux-postinstall/)
- [YouTube : erreur 153](https://simonwillison.net/2025/Dec/1/youtube-embed-153-error/)
- [OpenSSH : restrictions des clés](https://lists.mindrot.org/pipermail/openssh-bugs/2020-May/021458.html)
