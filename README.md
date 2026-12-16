# Moodio

> Le projet s'appelait « Data Music ». Les noms techniques n'ont pas changé : dépôt `data_music`, base `data_music`, préfixe `datamusic:` dans le navigateur.

Plateforme dédiée au vinyle : recherche de disques, collection, wantlist, playlists écoutables et partage entre diggers.
Réalisée avec **Vite + React**, animations **GSAP**, bilingue **FR / EN**.

- Concept et état de l'art : [02_Concept_Etat_de_l_art.md](02_Concept_Etat_de_l_art.md)
- Règles techniques : [01_Configuration_Technique.md](01_Configuration_Technique.md)
- Mise en ligne et serveur : [03_Mise_en_ligne_Serveur.md](03_Mise_en_ligne_Serveur.md)

## Démarrer

Il faut Node.js **22.12 ou plus récent**.

Le site a besoin de l'API (dossier `server/`) : comptes, listes, playlists et catalogue sont sur le serveur. En local, démarrer d'abord la base MySQL et l'API (voir [server/README.md](server/README.md)), puis :

```bash
npm install     # installe les dépendances (une seule fois)
npm run dev     # lance le site en local (les appels à /api vont à l'API locale)
```

Sans identifiants Discogs dans `server/.env`, le catalogue est indisponible en local (comptes, listes et playlists fonctionnent).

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

## Le catalogue

Les disques, artistes et labels viennent de **Discogs**, par le serveur (la clé reste sur le serveur). La page d'accueil (« Explorer le catalogue », visible connecté ou non) montre les disques Discogs des morceaux des **playlists publiques** des membres (playlist publique et profil public), les plus récemment ajoutés d'abord : route `GET /api/catalogue/accueil`.

## Qui voit quoi

| | Visiteur | Membre connecté |
|---|---|---|
| Accueil (`/`) et connexion (`/connexion`) | ✅ | ✅ |
| Fiches disque / artiste / label, écoute (vidéos du disque ou de l'import) | ✅ | ✅ |
| Collection, wantlist, note, ajout à une playlist, proposer une vidéo | ❌ → le bouton mène à la connexion, puis ramène à la page | ✅ |
| `/collection`, `/wantlist`, `/playlists`, `/profil` | ❌ → redirigé vers la connexion | ✅ |
| `/u/:username` (profil d'un membre) | ✅ si le profil est public (lecture seule) | ✅ si le profil est public, si c'est le mien, ou si je suis un abonné accepté ; sinon « Ce profil est privé 🔒 » et « Demander à s'abonner » |
| `/playlist/:id` | ✅ seulement si la playlist **et** le profil de son auteur sont publics (lecture seule) | ✅ les siennes, et les publiques des autres |
| `/bienvenue` (choix du username) | ❌ | ✅ une seule fois, après l'inscription : obligatoire avant toute autre page |
| Bouton **Avis** (flottant, et lien dans le pied de page), avec repère épinglé sur la page | ❌ non affiché | ✅ |
| En-tête | bouton **Connexion** | liens **Collection · Wantlist · Playlists** + bouton **Mon profil** (avec la photo) |

La protection est dans [src/App.jsx](src/App.jsx) (toutes les routes sous `<RouteProtegee />`) ; le menu est dans [src/components/Header.jsx](src/components/Header.jsx).

## Fonctionnalités disponibles (étapes 1 à 8 de la feuille de route)

| Fonction | Où |
|---|---|
| Recherche avec autocomplétion (clavier ↑ ↓ Entrée Échap), avec la pochette, la photo de l'artiste ou le logo du label ; « @nom » pour chercher uniquement un membre | Barre en haut de chaque page |
| Filtres **cumulatifs** (cases à cocher : genre, style, format, artiste, label, pays, période) avec nombre de résultats, styles rangés par genre (classification Discogs), et tri, gardés dans l'URL | Accueil, Collection, Wantlist, fiches artiste/label, playlists |
| Fiche disque : infos, tracklist, ▶ écouter (un morceau ou tout le disque), + ajouter à une playlist | `/disque/:id` |
| Playlists : couverture faite des pochettes (la première, ou les quatre premières), description (200 caractères), ▶ centré pour écouter depuis la carte ou la couverture de la page ; créer (même fenêtre partout : nom, **publique par défaut**, option « Inviter un collaborateur » qui ouvre la fenêtre d'invitation juste après), renommer, ajouter / retirer / réordonner des morceaux (glisser-déposer à la souris, au doigt avec la poignée ⠿, ou au clavier), filtrer pour écouter une sélection sur mesure, public / privé, partager, supprimer. Dans le tableau : lien vers le disque de chaque morceau et icône **partager** (lien du morceau, sa ligne est mise en avant à l'arrivée, la page restant en haut) | `/playlists`, `/playlist/:id` |
| Mini-lecteur YouTube intégré (la vidéo est un carré de 200 × 200 px, le minimum autorisé par YouTube) : continue pendant la navigation, file d'attente, **lecture aléatoire** 🔀 (mémorisée ; désactivée, la file reprend l'ordre d'origine), « Proposer une vidéo » si aucune n'est trouvée. Pour le morceau : **partager**, **+** (fenêtre centrée « Ajouter à une playlist » : couverture et nom de chaque playlist, ✓ si le morceau y est déjà, recherche au-delà de 12 playlists, « Nouvelle playlist » avec ce morceau) et, pour mes playlists et les collaboratives, le menu **⋯** (supprimer le morceau de la playlist). La file montre la pochette de chaque morceau ; son menu ⋯ propose partager, retirer de la file, supprimer de la playlist. **Sur mobile** : une poignée fine en haut invite au balayage ; à droite de la vidéo, la file et fermer en haut, puis le titre (2 lignes au plus, aligné à gauche), l'artiste et la progression, puis partager / + / ⋯ ; sous la vidéo, sur toute la largeur : aléatoire à gauche, précédent · lecture · suivant au centre, son à droite ; la file se déplie en plein écran : le lecteur suit le doigt (glisser vers le haut, vers le bas pour replier) puis finit sa course en douceur, selon la vitesse du geste ou la moitié du chemin ; le bouton file et Échap font la même animation ; la vidéo reste visible en haut. Un doigt posé sur le lecteur, vidéo comprise, ne fait jamais défiler la page derrière | En bas de l'écran, centré |
| Import rekordbox (XML lu dans le navigateur) : arborescence, aperçu ; BPM et tonalité (Camelot) affichés, filtrés, triés et modifiables | `/playlists/importer`, `/playlist/:id` |
| **Smart playlist** (option de l'auteur) : les morceaux s'affichent et se jouent dans un ordre qui s'enchaîne bien (tonalités voisines sur la roue Camelot, BPM proches), avec une pastille « parfait / bon / difficile » par transition. Désactivée, l'ordre d'origine (celui de l'import) revient tel quel | `/playlist/:id` |
| Social : recherche de membres (membres connectés), profils `/u/username`, abonnements (demande à accepter si le profil est privé), abonnés et abonnements, playlists suivies (« Indisponible » si l'auteur la repasse en privé) avec leur **compteur d'abonnés**, copie des morceaux d'une autre playlist | Barre de recherche, `/u/:username`, `/profil`, `/playlists` |
| **Playlists collaboratives** : l'auteur invite ses abonnés ou des membres au profil public (fenêtre avec recherche, menu ⋯ ou à la création : on sélectionne plusieurs profils avec « Inviter », puis « Envoyer » les invite tous) ; l'invité **accepte ou refuse** (profil, ou bandeau sur la playlist, qu'il peut regarder avant de répondre) ; une fois accepté, il ajoute, retire et réordonne les morceaux (« ajouté par @… ») ; le nom, la visibilité et l'option smart restent à l'auteur ; un collaborateur peut quitter la playlist | `/playlist/:id`, `/playlists` |
| Fiches artiste et label avec discographie | `/artiste/:id`, `/label/:id` |
| Connexion, inscription (avec un code d'invitation) | `/connexion` |
| Choix du username après l'inscription (vérifié en direct), ou « Passer » → `username01`, `username02`… | `/bienvenue` |
| Collection et wantlist : ajout, retrait, note ; passer un disque de la wantlist à la collection l'enlève de la wantlist ; ▶ sur chaque pochette pour écouter le disque sans quitter la page | Fiches + `/collection`, `/wantlist` |
| Mon profil : photo (icône « modifier » → fenêtre importer / supprimer ; sans photo, silhouette « profil »), abonnés et abonnements en haut (fenêtre avec recherche ; Suivre / Supprimer ; cadenas sur la photo des profils privés), **notifications** dans l'application, sans e-mail : demandes d'abonnement et invitations à collaborer (pastille rouge sur l'onglet Profil et sur ma photo de l'en-tête, fenêtres accepter / refuser), public / privé (privé par défaut), partage du lien, username, mot de passe, déconnexion, suppression. L'e-mail n'est affiché nulle part | `/profil` |

La page Sales et les prix ont été **retirés** (abandonnés dans le nouveau brief).

**Catalogue Discogs :** la recherche, les fiches disque, artiste et label et les pochettes viennent de Discogs (mention « Data provided by Discogs » en bas de page). « Importer depuis Discogs » (Collection, Wantlist) reprend les listes **publiques** d'un compte Discogs, avec les notes. Sans identifiants Discogs sur le serveur, le catalogue est indisponible.

**YouTube :** quand le serveur a une clé, « Importer » accepte le lien d'une playlist **publique ou non répertoriée** (1 000 vidéos au plus), et un morceau sans vidéo connue est cherché sur YouTube (100 recherches par jour pour tout le site, résultat partagé). La page « Confidentialité et conditions » (`/confidentialite`) est exigée par les règles de YouTube.

**Analyser la playlist** (auteur et collaborateurs) : pour les morceaux incomplets, retrouve le vinyle sur Discogs (le maxi ou single de préférence à l'album, et son pressage le plus ancien), le BPM et la tonalité sur GetSongBPM. Rien n'est modifié sans accord : les propositions sûres sont cochées d'office, celles « à vérifier » non. Un BPM venu de rekordbox ou saisi à la main n'est jamais remplacé. L'analyse tourne sur le serveur (300 morceaux par passage) : on peut quitter la page.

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
│   ├── Avatar.jsx           Photo de profil ronde (ou silhouette « profil »), cadenas si privé
│   ├── Fenetre.jsx          Fenêtre modale réutilisable (<dialog> natif, rendu dans <body>)
│   ├── FenetreNouvellePlaylist.jsx  Fenêtre « Nouvelle playlist », la même partout
│   ├── Reseau.jsx           Compteurs abonnés / abonnements et leur fenêtre avec recherche
│   ├── InviterCollaborateur.jsx  Fenêtre « Inviter un collaborateur » (abonnés, profils publics)
│   ├── ListeInvitations.jsx Invitations à collaborer reçues (accepter / refuser)
│   ├── ChampUsername.jsx    Champ username avec vérification en direct
│   ├── Lecteur.jsx          Mini-lecteur YouTube centré en bas de l'écran
│   ├── Retour.jsx           Bouton flottant « Avis », sa fenêtre et le repère épinglé (membres)
│   ├── MenuPlaylist.jsx     Bouton « + » et sa fenêtre « Ajouter à une playlist »
│   ├── BoutonPartager.jsx   Icône « partager » d'un morceau (partage du téléphone, ou lien copié)
│   ├── MenuActions.jsx      Menu « ⋯ » (accessible au clavier ; flottant dans le lecteur)
│   ├── CouverturePlaylist.jsx · Egaliseur.jsx (barres animées du morceau en cours)
│   └── …                    Tracklist, Vignette, Chargement, PiedDePage, LanguageSwitcher
├── context/
│   ├── AuthContext.jsx      Utilisateur connecté, partagé dans tout le site
│   ├── ListesContext.jsx    Collection et wantlist, partagées dans tout le site
│   ├── PlaylistsContext.jsx Mes playlists
│   ├── NotificationsContext.jsx Demandes et invitations en attente (pastille rouge)
│   └── LecteurContext.jsx   Le lecteur et sa file d'attente (la musique continue entre les pages)
├── data/
│   └── genres.js            Classification des genres et styles (noms Discogs)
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
│   ├── auth.js · listes.js · playlists.js · ecoute.js · social.js · catalogue.js   Ce que les pages appellent
│   ├── api/                 Les appels au serveur (client.js = les appels à /api)
│   └── usernames.js · videosDiscogs.js   Règles du username, vidéos d'un disque
├── utils/                   rekordbox.js (lire l'export), tonalite.js (Camelot),
│                            enchainement.js (ordre « smart playlist »),
│                            filtrerMorceaux.js, filtres.js, stockage.js, visuel.js (couleurs générées),
│                            image.js (recadrage de la photo), partage.js (partager un lien, celui d'un morceau), pochettes.js (pochettes en mémoire),
│                            morceaux.js (piste → morceau), youtube.js (lien → identifiant, chargement du lecteur), texte.js
└── styles/                  index.css (variables) · layout.css · composants.css

server/                      L'API Node.js et les migrations MySQL (voir server/README.md)
Dockerfile · .dockerignore   Fabriquer l'image du site (Coolify)
deploiement/                 nginx.conf (serveur web) · tester-conteneur.sh
.github/workflows/           verification.yml : vérification automatique sur GitHub
```

**Ajouter une fonction :** l'écrire dans `src/services/api/`, puis l'exporter dans `src/services/…js`. Les règles d'accès sont toujours vérifiées par l'API, jamais seulement par le site.

## Règles du projet

- Toutes les animations utilisent **GSAP** (importer depuis `src/animations/gsapSetup.js`).
- Aucun texte en dur dans les pages : utiliser `t('cle')` et ajouter la clé dans `fr.json` **et** `en.json`.
- Les pages ne lisent jamais directement les données : elles passent par `src/services/`.
- Code commenté en français, de façon didactique.
