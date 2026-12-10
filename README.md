# Moodio

> Le projet s'appelait « Data Music ». Les noms techniques n'ont pas changé : dépôt `data_music`, base `data_music`, préfixe `datamusic:` dans le navigateur.

Plateforme dédiée au vinyle : recherche de disques, collection, wantlist, playlists écoutables et partage entre diggers.
Réalisée avec **Vite + React**, animations **GSAP**, bilingue **FR / EN**.

- Concept et état de l'art : [02_Concept_Etat_de_l_art.md](02_Concept_Etat_de_l_art.md)
- Règles techniques : [01_Configuration_Technique.md](01_Configuration_Technique.md)
- Mise en ligne et serveur : [03_Mise_en_ligne_Serveur.md](03_Mise_en_ligne_Serveur.md)

## Démarrer

Il faut Node.js **22.12 ou plus récent**.

```bash
npm install     # installe les dépendances (une seule fois)
npm run dev     # lance le site en local
```

Grâce à l'option `--host`, le terminal affiche deux adresses :
- `Local` → pour l'ordinateur
- `Network` → à ouvrir sur un téléphone connecté au **même Wi-Fi** (YouTube refuse de jouer sur une adresse IP : tester l'écoute sur le site en ligne)

Autres commandes : `npm run build` (version finale dans `dist/`), `npm run preview` (tester cette version), `npm run lint` (vérification du code).

## Mise en ligne

Le site est en ligne sur <https://moodio.edwrd.fr> (VPS géré avec Coolify), avec de vrais comptes, sur invitation.

1. Travailler sur une **branche**, puis la pousser sur GitHub.
2. Ouvrir une **Pull Request** vers `main` : GitHub vérifie le code, l'image Docker et le conteneur.
3. **Fusionner** quand la vérification est verte : Coolify met le site à jour.

Détails, règles à respecter sur le serveur et dépannage : [03_Mise_en_ligne_Serveur.md](03_Mise_en_ligne_Serveur.md).

## Deux modes

| | **Démo** | **API** |
|---|---|---|
| Commande | `npm run dev` | `npm run dev:api`, avec l'API locale (voir [server/README.md](server/README.md)) |
| Où | Sur le Mac | Le site en ligne (image Docker) |
| Comptes, listes, playlists | Dans le navigateur (localStorage) | Sur le serveur (MySQL) |
| Inscription | Libre | Avec un **code d'invitation** |
| Google / Apple / Microsoft, mot de passe oublié | Simulés | Masqués pour l'instant (passe 2B) |

Le catalogue (31 disques, artistes, labels) vient pour l'instant de `src/data/demo/` dans les deux modes. Le choix du mode est dans [src/services/mode.js](src/services/mode.js).

### Le mode démo

Compte de démonstration, déjà rempli : **demo@datamusic.fr** / **demo1234** (username `@digger_demo`)
(Les boutons « Continuer avec Google / Apple / Microsoft » sont simulés.)

Pour repartir de zéro : vider le stockage du site dans les outils de développement du navigateur.

## Qui voit quoi

| | Visiteur | Membre connecté |
|---|---|---|
| Accueil (`/`) et connexion (`/connexion`) | ✅ | ✅ |
| Fiches disque / artiste / label | ❌ → redirigé vers la connexion | ✅ |
| `/collection`, `/wantlist`, `/playlists`, `/profil` | ❌ → redirigé vers la connexion | ✅ |
| `/u/:username` (profil d'un membre) | ✅ si le profil est public (lecture seule) | ✅ si le profil est public, si c'est le mien, ou si je suis un abonné accepté ; sinon « Ce profil est privé 🔒 » et « Demander à s'abonner » |
| `/playlist/:id` | ✅ seulement si la playlist **et** le profil de son auteur sont publics (lecture seule) | ✅ les siennes, et les publiques des autres |
| `/bienvenue` (choix du username) | ❌ | ✅ une seule fois, après l'inscription : obligatoire avant toute autre page |
| En-tête | bouton **Connexion** | liens **Collection · Wantlist · Playlists** + bouton **Mon profil** (avec la photo) |

La protection est dans [src/App.jsx](src/App.jsx) (toutes les routes sous `<RouteProtegee />`) ; le menu est dans [src/components/Header.jsx](src/components/Header.jsx).

## Fonctionnalités disponibles (étapes 1 à 8 de la feuille de route)

| Fonction | Où |
|---|---|
| Recherche avec autocomplétion (clavier ↑ ↓ Entrée Échap), avec la pochette, la photo de l'artiste ou le logo du label ; « @nom » pour chercher uniquement un membre | Barre en haut de chaque page |
| Filtres **cumulatifs** (cases à cocher : genre, style, format, artiste, label, pays, période) avec nombre de résultats, styles rangés par genre (classification Discogs), et tri, gardés dans l'URL | Accueil, Collection, Wantlist, fiches artiste/label, playlists |
| Fiche disque : infos, tracklist, ▶ écouter (un morceau ou tout le disque), + ajouter à une playlist | `/disque/:id` |
| Playlists : couverture faite des pochettes (la première, ou les quatre premières), description (200 caractères), ▶ centré pour écouter depuis la carte ; créer, renommer, ajouter / retirer / réordonner des morceaux (glisser-déposer à la souris, au doigt avec la poignée ⠿, ou au clavier), filtrer pour écouter une sélection sur mesure, public / privé, partager, supprimer | `/playlists`, `/playlist/:id` |
| Mini-lecteur YouTube intégré (la vidéo est un carré de 200 × 200 px, le minimum autorisé par YouTube) : continue pendant la navigation, file d'attente, **lecture aléatoire** 🔀 (mémorisée ; désactivée, la file reprend l'ordre d'origine), « Proposer une vidéo » si aucune n'est trouvée. À côté de chaque titre : **+** (ajouter à une playlist, ou en créer une avec ce morceau) et, pour mes playlists et les collaboratives, la **corbeille** (supprimer le morceau de la playlist) | En bas de l'écran, centré |
| Import rekordbox (XML lu dans le navigateur) : arborescence, aperçu, vinyles retrouvés ; BPM et tonalité (Camelot) affichés, filtrés, triés et modifiables | `/playlists/importer`, `/playlist/:id` |
| **Smart playlist** (option de l'auteur) : les morceaux s'affichent et se jouent dans un ordre qui s'enchaîne bien (tonalités voisines sur la roue Camelot, BPM proches), avec une pastille « parfait / bon / difficile » par transition. Désactivée, l'ordre d'origine (celui de l'import) revient tel quel | `/playlist/:id` |
| Social : recherche de membres (membres connectés), profils `/u/username`, abonnements (demande à accepter si le profil est privé), abonnés et abonnements, playlists suivies (« Indisponible » si l'auteur la repasse en privé) avec leur **compteur d'abonnés**, copie des morceaux d'une autre playlist | Barre de recherche, `/u/:username`, `/profil`, `/playlists` |
| **Playlists collaboratives** : l'auteur invite certains de ses abonnés, qui ajoutent, retirent et réordonnent les morceaux (« ajouté par @… ») ; le nom, la visibilité et l'option smart restent à l'auteur ; un collaborateur peut quitter la playlist | `/playlist/:id`, `/playlists` |
| Fiches artiste et label avec discographie | `/artiste/:id`, `/label/:id` |
| Connexion, inscription, mot de passe oublié, connexion via Google/Apple/Microsoft | `/connexion` |
| Choix du username après l'inscription (vérifié en direct), ou « Passer » → `username01`, `username02`… | `/bienvenue` |
| Collection et wantlist : ajout, retrait, note, « Je l'ai acheté », ▶ sur chaque pochette pour écouter le disque sans quitter la page | Fiches + `/collection`, `/wantlist` |
| Mon profil : photo, username, public / privé (privé par défaut), partage du lien, mot de passe, déconnexion, suppression | `/profil` |

La page Sales et les prix ont été **retirés** (abandonnés dans le nouveau brief).

**Écoute en mode démo :** 16 disques sur 31 ont des vidéos YouTube (champ `videos`, comme dans l'API Discogs, identifiants vérifiés). Pour les autres morceaux, le lecteur affiche « Pas d'écoute disponible » et propose de coller un lien YouTube. La recherche automatique sur YouTube (dernier recours) demandera un serveur et une clé d'API : elle est prévue mais désactivée.

**Catalogue Discogs (mode API) :** quand le serveur a des identifiants Discogs, la recherche, les fiches disque, artiste et label et les pochettes viennent de Discogs (mention « Data provided by Discogs » en bas de page). « Importer depuis Discogs » (Collection, Wantlist) reprend les listes **publiques** d'un compte Discogs, avec les notes. Les disques de démo restent lisibles. Sans identifiants, le catalogue reste celui de la démo.

**YouTube (mode API) :** quand le serveur a une clé, « Importer » accepte le lien d'une playlist **publique ou non répertoriée** (1 000 vidéos au plus), et un morceau sans vidéo connue est cherché sur YouTube (100 recherches par jour pour tout le site, résultat partagé). En mode démo, l'import affiche un exemple. La page « Confidentialité et conditions » (`/confidentialite`) est exigée par les règles de YouTube.

**Analyser la playlist** (auteur et collaborateurs) : pour les morceaux incomplets, retrouve le vinyle sur Discogs (le maxi ou single de préférence à l'album, et son pressage le plus ancien), le BPM et la tonalité sur GetSongBPM. Rien n'est modifié sans accord : les propositions sûres sont cochées d'office, celles « à vérifier » non. Un BPM venu de rekordbox ou saisi à la main n'est jamais remplacé. L'analyse tourne sur le serveur (300 morceaux par passage) : on peut quitter la page. En mode démo : vinyles du catalogue de démonstration seulement.

À venir (voir la feuille de route du [document de concept](02_Concept_Etat_de_l_art.md#8-feuille-de-route)) : export vers YouTube.

## Organisation des fichiers

```
src/
├── main.jsx                 Point d'entrée : branche React + les "Providers"
├── App.jsx                  En-tête, pied de page et table des routes
├── animations/
│   ├── gsapSetup.js         Configuration centrale de GSAP
│   └── useApparition.js     Animation d'entrée en cascade (attribut data-anim)
├── components/              Briques réutilisables
│   ├── Header.jsx           En-tête (recherche, navigation, compte, langue)
│   ├── BarreRecherche.jsx   Champ de recherche avec autocomplétion
│   ├── CarteDisque.jsx      Carte d'un disque · GrilleDisques.jsx : la grille
│   ├── Pochette.jsx         Pochette générée + vinyle qui sort au survol
│   ├── PanneauFiltres.jsx   Filtres et tri
│   ├── BoutonsListe.jsx     Boutons Collection / Wantlist
│   ├── NoteEtoiles.jsx      Notation 1 à 5 étoiles
│   ├── FicheEntite.jsx      Modèle commun aux fiches artiste et label
│   ├── RouteProtegee.jsx    Redirige les visiteurs vers /connexion (et vers /bienvenue sans username)
│   ├── Avatar.jsx           Photo de profil ronde (ou initiale colorée)
│   ├── ChampUsername.jsx    Champ username avec vérification en direct
│   ├── Lecteur.jsx          Mini-lecteur YouTube centré en bas de l'écran
│   ├── MenuPlaylist.jsx     Bouton « + Ajouter à une playlist » et son menu
│   ├── CouverturePlaylist.jsx · Egaliseur.jsx (barres animées du morceau en cours)
│   └── …                    Tracklist, Vignette, Chargement, PiedDePage, LanguageSwitcher
├── context/
│   ├── AuthContext.jsx      Utilisateur connecté, partagé dans tout le site
│   ├── ListesContext.jsx    Collection et wantlist, partagées dans tout le site
│   ├── PlaylistsContext.jsx Mes playlists
│   └── LecteurContext.jsx   Le lecteur et sa file d'attente (la musique continue entre les pages)
├── data/
│   ├── genres.js            Classification des genres et styles (noms Discogs)
│   └── demo/                Données de démonstration (JSON)
├── hooks/
│   ├── useChargement.js     Appeler un service et suivre "chargement / erreur"
│   ├── useFiltresUrl.js     Lire et écrire les filtres dans l'adresse
│   ├── useGlisserDeposer.js Réordonner une liste à la souris, au doigt ou au clavier
│   ├── useFileActions.js    Enregistrer les actions l'une après l'autre
│   └── useVerificationUsername.js  Vérifier un username pendant la frappe
├── i18n/                    Traductions (fr.json, en.json)
├── pages/                   Une page = une route
│   ├── Recherche.jsx · FicheDisque.jsx · FicheArtiste.jsx · FicheLabel.jsx
│   ├── Connexion.jsx · Bienvenue.jsx (username) · MaListe.jsx (collection / wantlist) · Profil.jsx
│   ├── Playlists.jsx (mes playlists) · Playlist.jsx (une playlist) · Importer.jsx (rekordbox)
│   └── ProfilPublic.jsx (profil d'un membre, /u/:username)
├── services/                ⚡ Seul endroit qui sait d'où viennent les données
│   ├── mode.js              Démo ou API ?
│   ├── auth.js · listes.js · playlists.js · ecoute.js · social.js   Aiguillages vers l'un ou l'autre
│   ├── demo/                Version démo : tout est dans le navigateur
│   ├── api/                 Version serveur (client.js = les appels à /api)
│   ├── catalogue.js         Disques, artistes, labels
│   └── usernames.js · videosDiscogs.js   Règles communes aux deux versions
│                            (catalogue.js : démo, ou Discogs par le serveur ; voir api/catalogue.js)
├── utils/                   rekordbox.js (lire l'export), vinyle.js (retrouver un disque), tonalite.js (Camelot),
│                            enchainement.js (ordre « smart playlist »),
│                            filtrerMorceaux.js, filtres.js, stockage.js, visuel.js (couleurs générées),
│                            image.js (recadrage de la photo), partage.js (partager un lien),
│                            morceaux.js (piste → morceau), youtube.js (lien → identifiant, chargement du lecteur), texte.js
└── styles/                  index.css (variables) · layout.css · composants.css

server/                      L'API Node.js et les migrations MySQL (voir server/README.md)
Dockerfile · .dockerignore   Fabriquer l'image du site (Coolify)
deploiement/                 nginx.conf (serveur web) · tester-conteneur.sh
.github/workflows/           verification.yml : vérification automatique sur GitHub
```

**Ajouter une fonction :** l'écrire dans `src/services/demo/` **et** `src/services/api/`, puis l'ajouter à l'aiguillage (`src/services/…js`). Les règles d'accès sont toujours vérifiées par l'API, jamais seulement par le site.

## Règles du projet

- Toutes les animations utilisent **GSAP** (importer depuis `src/animations/gsapSetup.js`).
- Aucun texte en dur dans les pages : utiliser `t('cle')` et ajouter la clé dans `fr.json` **et** `en.json`.
- Les pages ne lisent jamais directement les données : elles passent par `src/services/`.
- Code commenté en français, de façon didactique.
