# Concept et état de l'art — Moodio

> Le projet s'appelait « Data Music » ; les noms techniques (dépôt, base) sont restés.

> Document de référence du projet. Il décrit **ce que fait la plateforme** (concept, fonctionnalités, parcours) et **avec quelles technologies** on peut la construire (état de l'art).
> Cadre : **prototype / portfolio**. On utilise de vraies données quand c'est possible (Discogs, YouTube, rekordbox) et des données de démonstration sinon.

> ⚠️ Les détails techniques des API (limites, adresses d'accès, conditions) évoluent. Ils sont à revérifier dans la documentation officielle au moment du développement.

**Comment lire ce document :**
- Sans mention particulière : demandé par le brief client.
- 💡 **Proposition** : idée ajoutée, à valider par le client.
- ❓ **À valider** : point ouvert qui demande une décision.

---

## Petit lexique

| Terme | Explication simple |
|---|---|
| **API** | « Guichet » qu'un service (Discogs, YouTube…) met à disposition pour que d'autres sites récupèrent ses données de façon automatique. |
| **Endpoint** | Une adresse précise de ce guichet, qui renvoie un type de donnée (ex. `/releases/123` → la fiche du disque n°123). |
| **Quota / limite de requêtes** | Nombre maximum de questions qu'on a le droit de poser à une API sur une période donnée. |
| **OAuth** | Système qui permet de se connecter « avec Google » (ou autre) sans créer de nouveau mot de passe. |
| **Cache** | Mémoire temporaire : on garde une réponse déjà reçue pour ne pas redemander la même chose à l'API. |
| **Scraping** | Lire automatiquement le contenu HTML d'un site qui n'a pas d'API. Technique fragile, souvent interdite par les conditions d'utilisation : **Moodio ne l'utilise pas**. La recherche de disques passe par l'API officielle de Discogs. |
| **Release** | Terme Discogs : une édition précise d'un disque (pays, année, pressage, format). |
| **Wantlist** | Liste des disques qu'on n'a pas encore mais qu'on aimerait trouver. |
| **Username** | Nom d'utilisateur public et unique (ex. `digger_paris`). Il sert d'adresse au profil : `/u/digger_paris`. |
| **Playlist** | Liste ordonnée de **morceaux** (et non de disques), que l'on peut écouter à la suite. |
| **Abonné / Abonnement** | Mes **abonnés** sont les personnes qui me suivent ; mes **abonnements** sont les personnes que je suis. |
| **Profil public / privé** | Un profil public est visible par les autres membres ; un profil privé apparaît dans la recherche mais son contenu reste caché. |
| **Lecteur intégré (embed)** | Lecteur vidéo d'un autre service (ici YouTube) affiché directement dans notre page. |
| **BPM** | *Beats per minute* : le tempo d'un morceau (ex. 124 BPM en house). Donnée essentielle pour un DJ. |
| **Tonalité / notation Camelot** | La tonalité musicale d'un morceau (ex. La mineur). La **roue Camelot** la note `8A`, `9B`… pour trouver d'un coup d'œil les morceaux qui s'enchaînent harmonieusement. |
| **VPS / Coolify** | Le **VPS** est le serveur loué chez OVH ; **Coolify** est son tableau de bord, qui met le site en ligne depuis GitHub. |
| **XML** | Format de fichier texte structuré par balises. Le logiciel DJ **rekordbox** l'utilise pour exporter sa bibliothèque. |

---

## 1. Vision et pitch

**Moodio est le compagnon du digger de vinyles : chercher un disque, gérer sa collection et sa wantlist, créer et écouter des playlists, et suivre d'autres passionnés pour découvrir de nouveaux morceaux.**

**Pour qui ?** Collectionneurs, DJ et « diggers », c'est-à-dire les amateurs qui fouillent les bacs à la recherche de disques précis.

**Quel problème ?**
- Les informations sont dispersées : la base de données des disques est sur Discogs, les écoutes sur YouTube, les playlists de travail dans rekordbox.
- Les découvertes musicales se font souvent ailleurs (playlists YouTube), et il est fastidieux de retrouver les vinyles correspondants.
- Partager ses trouvailles et suivre les sélections d'autres diggers demande de jongler entre plusieurs outils qui ne parlent pas de vinyle.

**Positionnement par rapport aux sites d'inspiration :**
- **Discogs** fait office de base de données collaborative (et de marketplace).
- **HHV, Decks, Juno, Deejay, Coldcuts Hot Wax** sont des boutiques en ligne : une source d'inspiration visuelle.
- **Spotify, YouTube Music** sont des services d'écoute, sans lien avec le vinyle.
- **Moodio** ne vend rien et ne compare pas les prix : c'est un **outil de découverte, d'organisation et de partage**, centré sur le disque et ses morceaux.

> **Abandonné :** l'affichage des prix et la liste des revendeurs (page Sales). Ces informations ne sont pas accessibles publiquement : l'API Discogs ne liste pas les annonces d'un disque, et les boutiques n'ont pas d'API.

---

## 2. Fonctionnalités

Chaque fonctionnalité est décrite par une *user story* (« En tant que… je veux… afin de… ») et par les données affichées.

### 2.1 Compte et connexion
> En tant que visiteur, je veux créer un compte afin de sauvegarder mes listes, mes playlists et suivre d'autres utilisateurs.

- Un visiteur non connecté n'accède qu'à l'**accueil** et à la page de **connexion**. Toutes les autres pages demandent d'être **connecté** : sinon il est renvoyé vers la connexion, puis ramené sur la page demandée. (Exception validée : un profil ou une playlist publics partagés par lien, voir 3.1.)
- Une fois connecté, le bouton « Connexion » de l'en-tête devient **« Mon profil »**, et les liens **Collection**, **Wantlist** et **Playlists** apparaissent.
- Inscription par **email + mot de passe** (avec confirmation de l'email), ou via un **compte de messagerie** : « Continuer avec Google / Apple / Microsoft » (OAuth).
- **Étape « Choisis ton username »**, juste après l'email et le mot de passe (ou après la première connexion OAuth) :
  - le champ vérifie **en direct** si le nom est libre (« ✓ disponible » / « déjà pris ») ;
  - règles : 3 à 20 caractères, lettres minuscules, chiffres, `_` et `.` ; `Digger` et `digger` sont considérés comme identiques ;
  - 💡 **Proposition** : une liste de noms réservés (`admin`, `moodio`, `support`…) ;
  - bouton **« Passer cette étape »** : un nom générique est attribué (`username01`, `username02`… le prochain numéro libre). Il reste modifiable depuis le profil.
- Mot de passe oublié, déconnexion, suppression du compte.

### 2.2 Recherche
> En tant qu'utilisateur, je veux chercher un disque, un artiste, un label ou un autre utilisateur depuis une seule barre de recherche.

- Barre de recherche présente sur toutes les pages, avec **autocomplétion** (suggestions pendant la frappe).
- Présentation des suggestions dans la liste déroulante :

| Type | Visuel | Lignes de texte |
|---|---|---|
| Disque | carré (pochette) | **Titre** · Artiste · *année (light)* |
| Artiste | rond | « Artiste » · **Nom** |
| Label | carré | « Label » · **Nom** |
| Utilisateur public | rond (photo de profil) | « Utilisateur » · **username** |
| Utilisateur privé | rond, atténué | « Utilisateur · Privé 🔒 » · **username** — mène à la page « profil privé » (demande d'abonnement possible) |
| 💡 Playlist publique | carré (mosaïque de pochettes) | « Playlist » · **Nom** · par *username* |

- Un profil privé **apparaît** dans la recherche (pour qu'on sache qu'il existe) mais son **contenu n'est pas accessible**. Le clic mène uniquement à la page « Ce profil est privé 🔒 », où l'on peut **demander à s'abonner** (voir 2.9). Pour l'accessibilité, la mention « privé » est annoncée par les lecteurs d'écran.
- Page de résultats complète : cartes de disques (pochette, titre, artiste, label, année, format).

### 2.3 Fiche disque
> En tant qu'utilisateur, je veux voir toutes les informations essentielles d'un disque et l'écouter.

Données affichées :
- Photo(s) de la pochette
- Titre, artiste, label, pays, année
- Format (LP, 12", 7", EP…)
- Genre et style
- **Tracklist**, avec pour chaque morceau : position (A1, B2…), titre, durée, **BPM** et **tonalité** quand ils sont connus (voir 5.5)
- Boutons **« Ajouter à la collection »** et **« Ajouter à la wantlist »**, qui deviennent « Retirer » si le disque est déjà dans la liste
- Sur chaque morceau : **▶ Écouter** et **« + Ajouter à une playlist »** (choix d'une playlist existante, ou « Nouvelle playlist… »)
- Bouton **« Écouter le disque »** : toute la tracklist part dans le lecteur
- L'artiste et le label sont des **liens vers leurs fiches**

### 2.4 Fiche artiste et fiche label
> En tant qu'utilisateur, je veux voir la discographie d'un artiste ou le catalogue d'un label afin de découvrir d'autres disques.

- Informations principales : nom, image, description, liens externes.
- **Discographie** : la liste des disques sortis par l'artiste ou le label.
- Filtres et tri : par année, par format.
- Chaque disque mène à sa fiche, et peut être ajouté directement à la collection ou à la wantlist.
- 💡 **Proposition** : un bouton « Écouter » qui lance une sélection de morceaux dans le lecteur.

### 2.5 Collection et wantlist
> En tant qu'utilisateur connecté, je veux gérer la liste des vinyles que je possède et celle des vinyles que je cherche.

- Deux listes, chacune avec sa page dans l'en-tête : **Collection** (ce que je possède) et **Wantlist** (ce que je cherche).
- Ajout depuis la fiche disque (ou depuis une fiche artiste / label).
- **Suppression** d'une référence depuis la page de la liste ou depuis la fiche.
- Déplacer un disque de la wantlist vers la collection (« Je l'ai acheté ! »).
- **Visibles sur le profil public** si le profil est public (voir 2.9).
- Import depuis Discogs : voir 2.12.

### 2.6 Notation
> En tant qu'utilisateur, je veux noter un disque de 1 à 5 étoiles afin de garder une trace de mes préférences.

- Note personnelle, visible dans la collection.
- Possibilité de trier sa collection par note.

### 2.7 Filtres
> En tant qu'utilisateur, je veux filtrer les disques et les morceaux afin de réduire une liste trop longue.

- Filtres disponibles : **genre, style, format, artiste, label, pays, année (ou période)**.
- **Filtres cumulatifs** *(fait, en démo)* : chaque critère est une liste de cases à cocher, on peut en cocher plusieurs.
  - Dans un même critère, les choix **s'additionnent** (« l'un ou l'autre ») : Style House + Acid House → les disques House **et** les disques Acid House.
  - Entre critères différents, ils **se combinent** : (House ou Acid House) **et** pays US.
  - Chaque choix affiche son **nombre de résultats**, qui tient compte des autres critères ; seuls les choix qui donnent des résultats sont proposés.
  - Les choix actifs sont rappelés en étiquettes « ✕ » ; les longues listes ont un champ de recherche.
  - Les filtres sont gardés dans l'adresse : un lien partagé garde la sélection.
- **Genres et styles fins** : on reprend la classification de Discogs (15 genres, plusieurs centaines de styles : Acid House, Deep House, Dub Techno, Roots Reggae, Post-Punk…). Dans le filtre « Style », les styles sont **rangés par genre**.
- **Nouveau : BPM et tonalité.**
  - Filtre **« plage de BPM »** (ex. 120 → 128) et filtre **« tonalité / Camelot »** (ex. `8A`).
  - Sur un disque, une plage indicative (ex. « 92–118 BPM »), calculée à partir de ses morceaux.
  - Un morceau sans BPM connu affiche « — » ; il n'est pas masqué tant qu'aucun filtre BPM n'est actif.
  - D'où viennent ces données : voir 5.5.
- Utilisables dans les résultats de recherche, dans la collection, la wantlist, les discographies et les **playlists**.
- **Playlist sur mesure** : dans une playlist, les filtres donnent une sélection qu'on écoute directement (« ▶ Écouter la sélection »). Ex. : ma playlist « Été » filtrée sur Deep House + années 1990.

### 2.8 Mon profil
> En tant qu'utilisateur connecté, je veux personnaliser mon profil et contrôler qui le voit.

Accessible par le bouton **« Mon profil »** de l'en-tête.
- **Photo de profil** : ajout, remplacement, suppression. Recadrage carré, affichage en rond. Formats JPG / PNG / WebP, 5 Mo maximum.
- **Modifier le username**, avec la même vérification de disponibilité qu'à l'inscription.
- **Public / privé** : un interrupteur, avec une phrase qui explique la conséquence (« Les autres membres pourront voir vos playlists publiques, votre collection et votre wantlist »).
- **Partager mon profil** : copie du lien `moodio…/u/username`. Sur mobile, ouverture de la fenêtre de partage du téléphone.
- **Demandes d'abonnement** (si le profil est privé) : liste des demandes reçues, avec **Accepter** / **Refuser**. Un abonné accepté voit le contenu du profil privé.
- **Abonnés** et **Abonnements** : deux compteurs cliquables qui ouvrent la liste des personnes (photo + username + bouton S'abonner / Se désabonner).
- **Paramètres du compte** (déjà en place) : changer de mot de passe, se déconnecter, supprimer le compte.

### 2.9 Profil public d'un autre utilisateur
> En tant qu'utilisateur, je veux découvrir la sélection d'un autre digger et le suivre.

Mise en page sur le modèle de la **fiche artiste**.
- Photo de profil (ronde), **username**.
- Nombre d'**abonnés** et d'**abonnements**.
- Boutons **S'abonner** / **Se désabonner** et **Partager**.
- Onglets : **Playlists** (publiques uniquement), **Collection**, **Wantlist**.
- On n'y accède que **par la barre de recherche** (ou par un lien partagé).
- Si le profil est **privé** : son contenu n'est pas accessible. La page (ou un lien direct) affiche « Ce profil est privé 🔒 » avec un bouton **« Demander à s'abonner »** (qui devient « Demande envoyée »). Une fois la demande acceptée, le profil s'affiche normalement.

### 2.10 Playlists
> En tant qu'utilisateur connecté, je veux rassembler des morceaux dans des playlists, les écouter et les partager.

Une page **Playlists** dans l'en-tête regroupe **toutes mes playlists**, quelle que soit leur origine, avec un badge indiquant celle-ci.

**Quatre origines :**

1. **Créée dans Moodio.** « Nouvelle playlist » → je la nomme → j'y ajoute des morceaux depuis les fiches disque ou les résultats de recherche.

2. **Importée de YouTube.** Je colle le lien (URL) d'une playlist YouTube.
   1. Moodio récupère la liste des vidéos ; chaque vidéo devient un morceau.
   2. Un **écran de prévisualisation** liste les morceaux trouvés ; je coche ou décoche chaque ligne.
   3. Quand le morceau existe en vinyle, un badge **« Trouvé en vinyle »** propose le disque correspondant, avec une validation pour les correspondances incertaines (voir 5.4).
   4. La playlist est créée : je peux la renommer et la modifier comme les autres.

3. **Importée de rekordbox (XML).** Pour les DJ : dans rekordbox, *Fichier › Exporter la collection au format XML*, puis je dépose ce fichier dans Moodio.
   1. Le fichier est **lu directement dans le navigateur** : aucune API n'est nécessaire, et le fichier n'est pas envoyé en entier sur un serveur.
   2. Moodio affiche l'arborescence des dossiers et playlists de rekordbox ; je coche celles à importer.
   3. Pour chaque morceau sont récupérés : titre, artiste, album, label, année, genre, **BPM** et **tonalité**, déjà analysés par rekordbox.
   4. Les **chemins des fichiers audio** de l'ordinateur ne sont **pas** conservés : ce sont des données personnelles, inutiles en ligne.
   5. Même suite que pour YouTube : recherche d'une vidéo pour l'écoute, correspondance vinyle proposée.

4. **Suivie.** La playlist d'un autre utilisateur que j'ai choisi de suivre (voir plus bas).

**Actions sur mes playlists :**
- Nommer, **renommer**.
- **Ajouter** et **retirer** des morceaux.
- **Réordonner** les morceaux par **glisser-déposer**, à la souris (on saisit la ligne) comme au doigt (on saisit la poignée ⠿, le reste de la ligne fait défiler la page). Au clavier : flèches haut / bas sur la poignée. Réordonner n'est possible que sur la playlist complète, sans tri ni filtre.
- **Public / privé.**
- **Partager** (copie du lien ou partage natif sur mobile).
- Supprimer.

**Playlist d'un autre utilisateur.** Possible seulement si **son profil ET sa playlist sont publics**. Deux actions :
- **Suivre** : la playlist apparaît dans ma page Playlists, en **lecture seule**, et reste **synchronisée** avec son auteur (elle évolue quand il la modifie). Je peux arrêter de la suivre.
- **Copier les morceaux dans…** : les morceaux sont ajoutés à une de mes playlists (ou à une nouvelle). Ensuite, ils m'appartiennent : les modifications de l'auteur ne me concernent plus.
- Si l'auteur repasse sa playlist (ou son profil) en privé, elle devient **« Indisponible »** chez ceux qui la suivent. Les copies, elles, sont conservées.

### 2.11 Écoute
> En tant qu'utilisateur, je veux écouter les morceaux et les playlists sans quitter Moodio.

- **Lecteur persistant** en bas de l'écran, **centré** : la musique continue pendant que je navigue d'une page à l'autre.
- **Mini-lecteur carré :** la vidéo YouTube est le petit visuel carré du lecteur (200 × 200 px). C'est la **plus petite taille autorisée** par YouTube (viewport minimum de 200 × 200 px, vidéo toujours visible, jamais en audio seul). Tout le reste (titre, boutons, progression, file) est dessiné par Moodio.
- **Piste d'évolution (Proposition) :** pour un lecteur 100 % libre, avec la pochette du disque à la place de la vidéo, il faudrait changer de source audio : extraits de 30 s (API Deezer, sans morceau entier) ou Spotify Web Playback SDK (Premium obligatoire).
- Contrôles : lecture / pause, précédent / suivant, barre de progression, volume, **file d'attente**.
- On peut écouter : un morceau, un disque entier, une playlist.
- **Source du son : le lecteur YouTube intégré** (voir 5.6). Pour lire un morceau, il faut l'identifiant de sa vidéo YouTube. Il est trouvé **au moment du clic sur ▶** (jamais à l'avance), dans cet ordre :
  1. **Notre cache** : la vidéo a déjà été trouvée pour ce morceau, par n'importe quel utilisateur.
  2. **Import YouTube** : la vidéo est fournie directement par la playlist importée.
  3. **Vidéos Discogs** : la liste de vidéos YouTube que la communauté Discogs a associées au disque.
  4. **Recherche YouTube**, en dernier recours, si le quota du jour le permet (voir 5.3).
- Toute vidéo trouvée est **mémorisée pour tout le monde** : un morceau n'est cherché qu'une seule fois.
- Si aucune vidéo n'est trouvée : « Pas d'écoute disponible pour ce morceau », avec un bouton **« Proposer une vidéo »** (coller un lien YouTube).
- 💡 **Proposition** : un lien « Mauvaise vidéo ? » sur le lecteur, pour signaler ou remplacer une correspondance fausse.
- Le lecteur YouTube doit rester **visible** (vignette vidéo dans le lecteur), conformément aux conditions de YouTube.

### 2.12 Import Discogs dans la collection et la wantlist
> En tant qu'utilisateur, je veux récupérer ma collection et ma wantlist Discogs sans tout ressaisir.

Sur la **Collection** comme sur la **Wantlist**, un bouton **« Importer depuis Discogs »** :
1. Je colle le lien de ma wantlist (ou de ma collection) Discogs.
2. Un **écran de prévisualisation** liste les disques trouvés ; je coche ou décoche chaque ligne.
3. La sélection est ajoutée à **la liste d'où l'import a été lancé**.
4. Les doublons sont ignorés automatiquement.

> **Réalisé (étape 7) :** je donne mon **nom d'utilisateur** Discogs et je coche Collection et / ou Wantlist. Tout est importé, sans doublon, avec mes notes Discogs (sauf si le disque a déjà une note dans Moodio). Pas d'écran de prévisualisation : une collection compte souvent des centaines de disques, et on retire facilement un disque ensuite. Seules les listes **publiques** sont lisibles (sinon, connexion OAuth Discogs : plus tard).

---

## 3. Parcours utilisateur et arborescence

### 3.1 Plan du site

```
Moodio
├── Accueil / Recherche ............... public
├── Connexion / Inscription ........... public
│     └── Étape « Choisis ton username » (ou Passer)
├── Fiche disque ...................... connecté
├── Fiche artiste ..................... connecté
├── Fiche label ....................... connecté
├── Collection  [Importer Discogs] .... connecté (lien dans l'en-tête)
├── Wantlist    [Importer Discogs] .... connecté (lien dans l'en-tête)
├── Playlists ......................... connecté (lien dans l'en-tête)
│     ├── [Nouvelle] [Importer YouTube] [Importer rekordbox]
│     └── Playlist (détail) ........... /playlist/:id
├── Profil public d'un utilisateur .... connecté, /u/:username
└── Mon profil ........................ connecté (bouton dans l'en-tête)
      ├── Photo · Username · Public/privé · Partager
      ├── Abonnés · Abonnements
      └── Mot de passe · Déconnexion · Suppression du compte

+ Lecteur audio : présent en bas de toutes les pages une fois connecté
```

✅ **Validé — le partage sans compte.** Partager un profil ou une playlist n'a d'intérêt que si la personne qui reçoit le lien peut voir quelque chose. Un **profil public** ou une **playlist publique** reçus par lien sont **visibles sans compte, en lecture seule**, avec une invitation à s'inscrire pour s'abonner, suivre ou copier. C'est une exception à la règle « tout est réservé aux membres sauf l'accueil ».

### 3.2 Parcours principal : de la découverte à la playlist

```
[Recherche] → [Fiche disque] ─┬→ ▶ Écouter un morceau → [Lecteur]
                              ├→ « + Ajouter à une playlist » → [Playlists] → Partager
                              ├→ « Ajouter à la collection / wantlist »
                              └→ [Fiche artiste / label] → [autre fiche disque]
```

### 3.3 Autres parcours

**Inscription**
```
[Connexion] → email + mot de passe (ou Google / Apple / Microsoft)
      → [Choisis ton username] ─┬→ nom libre ✓ → [Accueil]
                                └→ « Passer » → username07 → [Accueil]
```

**Social**
```
[Recherche « digger »] ─┬→ profil privé 🔒 → « Demander à s'abonner » → (accepté) → [Profil]
                        └→ [Profil public] → S'abonner
                               └→ [Playlist publique] ─┬→ Suivre → [Mes playlists]
                                                       └→ Copier les morceaux dans… → [Ma playlist]
```

**Imports de playlist**
```
[Playlists] → « Importer » ─┬→ YouTube : coller le lien
                            └→ rekordbox : déposer le fichier XML → cocher les playlists
      → [Prévisualisation : cocher / valider les correspondances vinyle]
      → « Créer la playlist » → [Playlist] (renommable, modifiable)
```

### 3.4 Correspondance avec le code existant

Le prototype actuel (mode démonstration) couvre la recherche, les fiches, les comptes, la collection, la wantlist, les notes, l'étape username, le profil enrichi, les playlists et l'écoute. Évolutions :

| Action | Fichiers |
|---|---|
| ✅ **Supprimé** (étape 3) | `src/pages/Sales.jsx`, `src/components/StatsPrix.jsx`, `src/utils/prix.js`, `src/data/demo/listings.json`, le lien Sales de l'en-tête et les traductions associées |
| ✅ **Créé / modifié** (étape 3) | `src/pages/Bienvenue.jsx` (étape username), `Profil.jsx` (photo, username, public/privé, partage), `Avatar.jsx`, `ChampUsername.jsx`, `useVerificationUsername.js`, `utils/image.js`, `utils/partage.js`, `services/auth.js` |
| ✅ **Créé** (étape 4) | `Playlists.jsx`, `Playlist.jsx`, `Lecteur.jsx`, `MenuPlaylist.jsx`, `CouverturePlaylist.jsx`, `Egaliseur.jsx`, `LecteurContext.jsx`, `PlaylistsContext.jsx`, `services/playlists.js`, `services/ecoute.js`, `utils/youtube.js`, `utils/morceaux.js` ; champ `videos` dans les disques de démo |
| **Créer** | `src/pages/ProfilPublic.jsx`, `src/services/social.js`, `src/utils/rekordbox.js` (lecture du XML) |
| **Faire évoluer** | `Profil.jsx` (abonnés, abonnements, demandes d'abonnement), `BarreRecherche.jsx` (types utilisateur et playlist, mention « Privé 🔒 »), `Tracklist.jsx` (BPM, tonalité), `utils/filtres.js` (BPM, tonalité) |

---

## 4. Modèle de données (simplifié)

Un « modèle de données » décrit les informations que la plateforme stocke et comment elles sont reliées.

| Entité | Informations principales |
|---|---|
| **Utilisateur** | id, email, **username** (unique), **photo**, **estPublic**, fournisseur de connexion (email, Google, Apple, Microsoft), langue, date d'inscription |
| **Abonnement** | abonné (utilisateur), suivi (utilisateur), date |
| **Disque** (release Discogs) | id Discogs, titre, format, pays, année, genres, styles, pochettes |
| **Artiste** | id Discogs, nom, image, description |
| **Label** | id Discogs, nom, image, description |
| **Morceau** | titre, artiste, position (A1, B2…), durée, **bpm**, **tonalité**, **source du bpm** (`rekordbox`, `getsongbpm`, `utilisateur`), **id de vidéo YouTube** + **source de la vidéo** (`import`, `discogs`, `recherche`, `utilisateur`) — partagés par tous les utilisateurs (cache), disque (facultatif) |
| **EntréeCollection** | utilisateur, disque, note (1 à 5), date d'ajout |
| **EntréeWantlist** | utilisateur, disque, date d'ajout |
| **Playlist** | propriétaire, nom, description, **estPublique**, origine (`creee`, `youtube`, `rekordbox`), lien source, dates de création et de modification |
| **MorceauPlaylist** | playlist, morceau, position, date d'ajout |
| **PlaylistSuivie** | utilisateur, playlist, date |
| **Import** | utilisateur, cible (playlist, collection ou wantlist), source (YouTube, rekordbox, Discogs), statut, date |

Relations :
- Un **disque** a un ou plusieurs **artistes**, un ou plusieurs **labels**, et plusieurs **morceaux**.
- Un **utilisateur** a plusieurs entrées dans sa **collection**, sa **wantlist**, et plusieurs **playlists**.
- Une **playlist** contient plusieurs **morceaux**, dans un ordre précis.
- Un **utilisateur** suit plusieurs utilisateurs et plusieurs playlists.

**Qui voit quoi ?**

| Profil | Playlist | Le propriétaire | Un autre membre | Un visiteur avec le lien (3.1) |
|---|---|---|---|---|
| Public | Publique | voit, modifie | voit, suit, copie | voit |
| Public | Privée | voit, modifie | ❌ | ❌ |
| Privé | Publique | voit, modifie | ❌, sauf abonnés acceptés : voient, suivent, copient | ❌ |
| Privé | Privée | voit, modifie | ❌ | ❌ |

La collection et la wantlist suivent la règle du profil : visibles par les autres membres si le profil est public.

---

## 5. État de l'art

### 5.1 Plateformes existantes (benchmark)

| Plateforme | Type | Catalogue | Recherche & filtres | Listes / playlists | Social | Écoute | À retenir |
|---|---|---|---|---|---|---|---|
| **Discogs** | Base collaborative + marketplace | Le plus vaste en vinyle | Très riches (format, pays, année, genre, style) | Collection, wantlist, listes | Profils publics, pas d'abonnements | Vidéos YouTube liées | La référence des données ; interface dense |
| **HHV** | Boutique (Allemagne) | Hip-hop, électro, soul | Genre, format, nouveautés | Liste de souhaits | — | Extraits | Mise en avant visuelle soignée |
| **Decks.de / Deejay.de** | Boutiques (Allemagne) | Électronique | Par genre | Liste de souhaits | — | Extraits | Écoute en série pensée pour les DJ |
| **Juno Records** | Boutique (Royaume-Uni) | Très large | Genre, format, date | Liste de souhaits | — | Extraits | Catalogue très lisible |
| **Coldcuts Hot Wax** | Disquaire indépendant | Sélection pointue | Basique | — | — | Extraits | Curation, ton « disquaire » |
| **Beatport** | Vente numérique pour DJ | Fichiers audio | **BPM, tonalité**, genre | Playlists, charts | Charts d'artistes | Extraits | Filtres DJ (BPM, tonalité) à imiter |
| **Spotify** | Streaming | Très vaste, peu de vinyle | Simple | Playlists, partage | Abonnements, profils | Complète (Premium) | Référence UX des playlists |
| **YouTube / YouTube Music** | Vidéo et streaming | Immense, raretés comprises | Simple | Playlists publiques / privées | Abonnements aux chaînes | Complète (gratuite avec pub) | Source d'écoute de Moodio |
| **Bandcamp** | Vente directe artistes | Indépendants | Par tag | Collection publique, wishlist | **Suivre des fans**, fil d'activité | Complète | Le modèle social le plus proche : « ma collection » + « je suis ce fan » |
| **RateYourMusic** | Base communautaire + notes | Très vaste | Avancée (genres fins) | Listes, notes | Profils, suivis | — | Notes et listes comme moyen de découverte |
| **Last.fm** | Historique d'écoute | Très vaste | Simple | — | Abonnés, voisins musicaux | Via services liés | Profil comme vitrine de goûts |

**Points forts à reprendre :** les données Discogs, les filtres BPM / tonalité de Beatport, l'expérience playlist de Spotify, le modèle social de Bandcamp (« ce que je possède » + « je suis ce fan »).

**Manques à combler :** aucune plateforme ne relie **vinyle + playlists écoutables + communauté de diggers**, ni n'importe une **playlist YouTube** ou une **bibliothèque rekordbox** vers des disques.

### 5.2 Plateformes sociales de musique : ce qu'on en retient

- **Bandcamp** : la collection est publique par défaut, on suit des fans dont on voit les achats dans un fil d'activité. Le meilleur modèle pour Moodio.
- **Spotify** : profils publics, playlists publiques / privées / collaboratives, compteur d'abonnés sur chaque playlist, partage par lien avec aperçu.
- **Instagram** (comme référence d'usage, pas musicale) : les profils privés reçoivent des **demandes d'abonnement**, que le propriétaire accepte ou refuse.
- **RateYourMusic** : listes thématiques partagées, très utilisées pour la découverte.

**Différenciation de Moodio :** une interface claire et visuelle, centrée sur le vinyle, avec l'écoute intégrée et l'import depuis YouTube et rekordbox.

### 5.3 Sources de données musicales

#### API Discogs (source principale du catalogue)
Elle sert pour la recherche, les fiches et l'import de collection / wantlist.

| Besoin | Endpoint |
|---|---|
| Recherche | `/database/search` (authentification obligatoire), filtres `type`, `format`, `genre`, `style`, `country`, `year`, `label`… |
| Fiche disque | `/releases/{id}` (contient aussi la liste `videos` : liens YouTube ajoutés par la communauté, utilisés pour l'écoute) |
| Fiche artiste + discographie | `/artists/{id}` et `/artists/{id}/releases` (paginée) |
| Fiche label + catalogue | `/labels/{id}` et `/labels/{id}/releases` (paginée) |
| Import wantlist | `/users/{nom}/wants` |
| Import collection | `/users/{nom}/collection/folders/0/releases` |

Contraintes :
- Limite d'environ **60 requêtes par minute** avec authentification, d'où l'importance du **cache**.
- Les **images** ne sont accessibles qu'avec authentification.
- **Import Discogs :** ne fonctionne que si la liste est **publique**. Sinon, il faut une connexion OAuth Discogs.
- Discogs **ne fournit pas de BPM** ni de tonalité (voir 5.5).
- Attribution obligatoire : afficher « Data provided by Discogs ».

#### API YouTube Data v3 (imports et recherche de vidéos)
- `playlistItems.list` récupère les vidéos d'une playlist (50 par page) : **1 unité** par appel.
- `search.list` trouve la vidéo d'un morceau (« artiste titre ») : il a son propre compteur, de **100 appels par jour** et par projet.
- Les autres appels partagent **10 000 unités par jour** : une page de playlist ou 50 vidéos coûtent 1 unité. Il y a donc environ **100 recherches de vidéos par jour pour tout le site**. Exemple : un DJ qui importe 300 morceaux rekordbox et les fait tous chercher épuiserait le quota pendant 3 jours.

**Stratégie d'économie du quota** (de la moins coûteuse à la plus coûteuse) :

| Solution | Coût en unités | Rôle |
|---|---|---|
| **Cache partagé** | 0 | Une vidéo trouvée est enregistrée pour tous les utilisateurs. Plus il y a de membres, plus le catalogue est déjà prêt. |
| **Vidéos Discogs** (champ `videos` des releases) | 0 | Couvre la plupart des morceaux des fiches disque. Limite : les disques rares n'en ont pas toujours. |
| **Import YouTube** | ~1 pour 50 morceaux | Fournit directement l'identifiant de chaque vidéo. |
| **Recherche à la demande** | 1 des 100 appels du jour | Lancée seulement au clic sur ▶, jamais lors d'un ajout ou d'un import : beaucoup de morceaux importés ne seront jamais écoutés. |
| **Contribution des utilisateurs** (« Proposer une vidéo ») | 0 | Comble les morceaux introuvables et enrichit le cache commun. |
| **Augmentation du quota** auprès de Google | — | Demande gratuite avec audit de conformité. Plusieurs semaines : à envisager seulement quand le site aura du trafic. |

```
Clic sur ▶
  → vidéo déjà dans notre cache ?             → lecture (0 unité)
  → sinon, vidéo trouvée dans Discogs ?        → lecture + mise en cache (0 unité)
  → sinon, recherche YouTube (si quota dispo)  → lecture + mise en cache (29 jours)
  → sinon : « Pas d'écoute disponible » + bouton « Proposer une vidéo »
```

⛔ **À ne pas faire :** multiplier les projets Google pour cumuler les quotas (interdit, risque de suspension), ou récupérer les résultats de youtube.com par scraping (interdit lui aussi).

#### MusicBrainz et Cover Art Archive
- Base musicale **ouverte et gratuite**, avec les pochettes via Cover Art Archive. Limite d'environ **1 requête par seconde**.
- Utile en **complément**, par exemple pour identifier un morceau lors d'un import.

#### Pistes futures
- **Spotify** et **Bandcamp** comme sources d'import supplémentaires.

### 5.4 Rapprochement d'un morceau avec un vinyle (matching)

Le défi : un titre de vidéo comme `Daft Punk - Around The World (Official Video) [HD]`, ou une ligne rekordbox, doit être rattaché à un disque Discogs.

**Pipeline proposé :**
1. **Récupérer** les titres (API YouTube) ou les champs titre / artiste / label (rekordbox, déjà propres).
2. **Nettoyer** : retirer « Official Video », « [HD] », « (Lyrics) », « Remastered », etc.
3. **Découper** en artiste et titre, sur le modèle « Artiste - Titre ».
4. **Chercher** sur Discogs : `/database/search?artist=…&track=…&format=Vinyl`.
5. **Calculer un score de similarité** avec Fuse.js (recherche approximative) ou la distance de Levenshtein (nombre de lettres à changer pour passer d'un mot à l'autre).
6. **Faire valider par l'utilisateur** :
   - score élevé → « Trouvé en vinyle », pré-coché ;
   - score moyen → « À vérifier » ;
   - aucun résultat → « Pas d'édition vinyle trouvée ». Le morceau reste quand même dans la playlist.

**Approches avancées** (non retenues pour le prototype) : empreinte audio (AcoustID), modèle de langage (LLM) pour les titres compliqués.

### 5.5 BPM et tonalité : quelles sources ?

Discogs ne fournit ni BPM ni tonalité. Plusieurs pistes existent, d'inégale qualité :

| Source | Données | Accès | Fiabilité | Verdict |
|---|---|---|---|---|
| **rekordbox XML** | BPM (`AverageBpm`) + tonalité (`Tonality`) | Fichier déposé par l'utilisateur, lu dans le navigateur | ⭐⭐⭐ Analysés par le logiciel du DJ | ✅ **Source prioritaire**, pour les morceaux importés |
| **API Deezer** | BPM (champ `bpm` de `/track/{id}`) | Conditions d'octobre 2026 : accès sur approbation, aucune copie des données, interdiction de les combiner à des vidéos | ⭐ Souvent 0 ou approximatif, pas de tonalité | ❌ Écarté (conditions) |
| **GetSongBPM** | BPM + tonalité, recherche par nom | Gratuite avec clé, **lien d'attribution obligatoire** | ⭐⭐ Correcte sur les titres connus | ✅ **Retenu** (« Analyser la playlist ») |
| **MetaBrainz** (MusicBrainz / AcousticBrainz) | AcousticBrainz fournissait BPM et tonalité | Projet **arrêté en 2022** (archives seulement). MetaBrainz annonce avoir ajouté BPM et tonalité à son API | ? | 🔍 À vérifier |
| **Spotify Audio Features** | BPM, tonalité, énergie… | **Fermé aux nouvelles applications** depuis novembre 2024 | — | ❌ Écarté |
| **Analyse audio** (Essentia.js, TempoCNN…) | BPM calculé à partir du son | Interdit sur l'audio YouTube (conditions d'utilisation) | — | ❌ Écarté |
| 💡 **Saisie par l'utilisateur** | BPM corrigé à la main | Dans l'interface | Selon l'utilisateur | 💡 Proposition, pour corriger les erreurs |

**Recommandation :**
1. Le BPM et la tonalité de **rekordbox** priment quand ils existent.
2. Sinon, **« Analyser la playlist »** cherche sur **GetSongBPM** (réponse gardée 30 jours, partagée), et propose le résultat : l'auteur l'accepte ou non.
3. L'interface indique la **source** et affiche **« BPM estimé »** quand la valeur ne vient pas de rekordbox.

### 5.6 Écoute intégrée : comparatif

| Solution | Écoute complète | Compte requis pour l'auditeur | Contraintes | Verdict |
|---|---|---|---|---|
| **YouTube IFrame Player API** | ✅ | Non | Lecteur visible obligatoire, publicités possibles, vidéos parfois supprimées ou bloquées par pays | ✅ **Retenu** |
| Spotify Web Playback SDK | ✅ | **Spotify Premium** obligatoire | Peu de vinyles rares au catalogue | ❌ Trop restrictif |
| Extraits 30 s (Deezer, iTunes) | ❌ 30 secondes | Non | Qualité correcte, mais extraits seulement | Solution de secours possible |

**Points d'attention :**
- Les conditions de YouTube interdisent d'extraire l'audio et de masquer complètement le lecteur.
- Sur mobile (iOS notamment), la lecture doit être lancée par un **geste de l'utilisateur** (un toucher), pas automatiquement.
- La lecture en arrière-plan quand le téléphone est verrouillé n'est pas garantie.

### 5.7 Formats d'import DJ

- **rekordbox XML** (retenu) : un fichier texte structuré.
  - `COLLECTION` contient tous les morceaux (`TRACK`), avec leurs informations (`Name`, `Artist`, `Album`, `Label`, `Year`, `Genre`, `AverageBpm`, `Tonality`…).
  - `PLAYLISTS` contient l'arborescence : des `NODE` de type `0` (dossier) et de type `1` (playlist), qui renvoient aux morceaux par leur identifiant.
  - Il se lit dans le navigateur avec `DOMParser`, sans bibliothèque.
- 💡 **Proposition d'extension** :
  - **Traktor** (`.nml`, du XML lui aussi) : facile à ajouter ensuite ;
  - **Serato** (format binaire) : plus complexe ;
  - fichiers **`.m3u`** ou **`.csv`** : simples, mais sans BPM fiable.

### 5.8 Authentification, social et images

**Ce qu'on attend d'un service de connexion :**
- Inscription email + mot de passe, avec **confirmation de l'email**.
- **Mot de passe oublié**.
- Connexion **OAuth** : « Continuer avec Google / Apple / Microsoft ».
- L'**étape username** après l'inscription, y compris après une connexion OAuth.

| Service | Points forts | Points faibles |
|---|---|---|
| **API Node.js + MySQL 8.4** ⭐ | Tourne sur le VPS disponible, léger, aucune dépendance à un service extérieur | Connexion, sessions et e-mails à développer nous-mêmes |
| Supabase Auth | Intégré à la base de données Supabase, OAuth inclus | Auto-hébergé, il demande au moins 4 Go de RAM et une dizaine de conteneurs : trop lourd pour un serveur partagé |
| Firebase Auth | Très répandu, bien documenté | Base NoSQL moins adaptée aux relations (abonnements, playlists) |
| Clerk | Composants d'interface prêts | Service séparé de la base de données |
| Auth0 | Très complet | Surdimensionné pour un prototype |

**Choix : une API Node.js et une base MySQL 8.4 LTS dédiée**, sur le VPS OVH géré avec Coolify (voir [03_Mise_en_ligne_Serveur.md](03_Mise_en_ligne_Serveur.md)). Supabase, envisagé au départ, n'est plus retenu. Pour le volet social :
- **Unicité du username** : une contrainte dans la base, insensible aux majuscules. La vérification « en direct » est un confort ; c'est la base qui tranche.
- **Public / privé** : les règles sont appliquées **dans l'API**, qui n'envoie jamais une playlist privée à quelqu'un d'autre, même en cas d'erreur dans l'interface. MySQL n'ayant pas de règles d'accès par ligne (Row Level Security), ces règles sont regroupées en un seul endroit et **testées automatiquement**.
- **Photos de profil** : fichiers sur un **volume** du serveur (dossier conservé entre deux versions du site), sauvegardé, avec redimensionnement.
- **Partage** : la **Web Share API** ouvre la fenêtre de partage native du téléphone ; sur ordinateur, copie du lien. Des **balises Open Graph** donnent un bel aperçu (photo, nom) quand le lien est collé dans une messagerie.

**Côté React :** une **route protégée** entoure toutes les pages sauf l'accueil et la connexion (et, si validé, les pages publiques partagées).

**RGPD :** conserver un minimum de données, permettre la suppression du compte, ne jamais stocker les mots de passe en clair, ne pas conserver les chemins de fichiers des imports rekordbox.

### 5.9 Stack technique recommandée

| Couche | Choix | Rôle |
|---|---|---|
| Interface | **Vite + React** (en place) | Construction des pages |
| Animations | **GSAP** (en place) | Transitions et interactions |
| Traductions | **react-i18next** (en place) | Français / anglais |
| Navigation | **React Router** (en place) | Adresses des pages |
| Chargement des données | **TanStack Query** | Appels aux API, cache, états « chargement » et « erreur » |
| Backend | **API Node.js** + base **MySQL 8.4 LTS** dédiée | Comptes, listes, playlists, abonnements, photos, appels à Discogs / YouTube / GetSongBPM |
| Écoute | **YouTube IFrame Player API** | Lecteur intégré |
| Hébergement | **VPS OVH + Coolify** (Docker) | Mise en ligne automatique depuis GitHub, sur `moodio.edwrd.fr` |

**Pourquoi un backend est-il obligatoire ?**
- Les **clés d'API** (Discogs, YouTube, GetSongBPM) ne doivent jamais être visibles dans le code du navigateur.
- Il faut **partager le cache** entre utilisateurs (vidéos trouvées, BPM) pour tenir dans les quotas.
- Les règles **public / privé** doivent être appliquées côté serveur.

---

## 6. Propositions (ce que le brief n'aborde pas encore)

| Thème | Idée | Pourquoi |
|---|---|---|
| **Social** | ✅ *Validé, intégré en 2.8 et 2.9* — **Demandes d'abonnement** pour les profils privés | Sans cela, un profil privé ne peut jamais être suivi : le propriétaire accepte ou refuse chaque demande. |
| | **Bloquer** un utilisateur, le retirer de ses abonnés | Protection contre le harcèlement. |
| | **Signaler** un profil, une photo, une playlist | Modération des contenus inappropriés (photos, usernames). |
| | **Fil d'activité** des abonnements | « Alex a créé une playlist », « Sam a ajouté 3 disques à sa collection » : le moteur de découverte. |
| | **Notifications** | Nouvel abonné, playlist suivie mise à jour. |
| **Playlists** | **Couverture automatique** (mosaïque des 4 premières pochettes) ou image personnalisée | Rend la page Playlists et la recherche visuelles. Couverture automatique : ✅ faite (la première pochette, ou les quatre premières). Image personnalisée : à faire. |
| | **Description** de playlist | Contexte (« warm-up deep house »). ✅ Faite (200 caractères au plus). |
| | **Playlists collaboratives** | Plusieurs membres ajoutent des morceaux. ✅ Fait : l'auteur invite certains de ses abonnés, qui ajoutent, retirent et réordonnent les morceaux (« ajouté par @… ») ; le nom, la visibilité et l'option smart restent à l'auteur. Un collaborateur peut quitter la playlist. |
| | **Compteur d'abonnés** sur une playlist | Valorise les meilleures sélections. ✅ Fait (page de la playlist, cartes). |
| | **Lecture aléatoire**, **export vers YouTube** | Usages attendus d'un lecteur. Lecture aléatoire : ✅ faite (bouton 🔀 dans le lecteur et sur chaque playlist, mémorisé ; désactivée, la file reprend l'ordre d'origine sans couper le morceau). Export vers YouTube : à faire. |
| **DJ** | **Morceaux compatibles** (BPM ± 3 %, tonalités voisines sur la roue Camelot) | Aide à construire un set : un vrai plus par rapport à Discogs. ✅ Fait sous la forme d'une **Smart playlist** activable : ordre calculé à l'affichage, l'ordre d'origine (import) revient quand on la désactive. |
| **Username** | Changement limité (ex. 1 fois tous les 30 jours) | Évite l'usurpation et les liens cassés. |
| | **Redirection** de l'ancien lien `/u/ancien-nom` | Les liens déjà partagés continuent de marcher. |
| | Ancien username **non réutilisable** pendant un délai | Évite qu'un autre ne prenne l'identité. |
| **RGPD** | Profil **privé par défaut** à l'inscription | Protection des données dès la conception (ou choix explicite à l'étape username). |
| | **Export de ses données** | Droit à la portabilité. |
| | Effet de la **suppression du compte** | Ses playlists disparaissent chez ceux qui les suivent ; les copies restent. À indiquer avant de confirmer. |
| **Accessibilité** | Lecteur pilotable au clavier, morceau en cours annoncé aux lecteurs d'écran | Le lecteur est présent sur toutes les pages. |
| **Déjà prévues** | Scan de code-barres (mobile), export CSV, mode sombre | Inchangées. |

> Retirée de la liste précédente : la « valeur de la collection », car elle reposait sur les prix.

---

## 7. Risques et contraintes

| Risque | Conséquence | Parade |
|---|---|---|
| Limites de requêtes Discogs | Site lent ou bloqué temporairement | Cache systématique, chargement progressif |
| Quota de recherche YouTube (≈ 100 / jour) | Morceaux sans écoute | Stratégie de 5.3 : cache partagé, vidéos Discogs, recherche seulement au clic sur ▶, contribution des utilisateurs, puis demande d'augmentation du quota |
| Vidéos supprimées ou bloquées par pays | Écoute impossible | Si le lecteur signale une erreur, retirer la vidéo du cache et relancer la recherche (étapes de 5.3), sinon marquer le morceau « indisponible » avec « Proposer une vidéo » |
| BPM absents ou faux | Filtres peu fiables | Priorité à rekordbox, mention « BPM estimé », correction par l'utilisateur |
| Qualité du matching vinyle | Mauvais disques proposés | Score de confiance + validation par l'utilisateur |
| Usurpation de username | Confusion, abus | Noms réservés, changements limités, signalement |
| Contenus inappropriés (photos, noms) | Image de la plateforme | Signalement, modération |
| Fuite d'une playlist ou d'un profil privé | Atteinte à la vie privée | Règles d'accès dans l'API, regroupées et testées |
| Harcèlement | Mauvaise expérience | Blocage, profils privés, demandes d'abonnement |
| Conditions d'utilisation des API | Retrait de l'accès | Attributions (Discogs, GetSongBPM), lecteur YouTube visible, pas de scraping |
| Données personnelles (RGPD) | Obligations légales | Données minimales, suppression et export du compte, chemins de fichiers non conservés |
| Serveur appartenant à un tiers | Arrêt ou changement indépendant de nous | Tout le projet est dans Git, sauvegardes hors du VPS, rôles formalisés avant d'accueillir de vrais comptes |
| Gêne des autres services du serveur | Panne chez le propriétaire | Conteneurs séparés, limites CPU / RAM, aucun port publié, base dédiée, liste d'interdits (voir 03) |
| Droits trop larges dans Coolify | Accès aux autres projets du serveur | Droits limités au projet ; rôle Admin en dernier recours, avec double authentification |
| Perte de la base | Comptes et playlists perdus | Sauvegardes planifiées et restauration testée |

---

## 8. Feuille de route

| Étape | Contenu | État |
|---|---|---|
| **1** | Recherche, fiche disque, fiches artiste et label | ✅ Fait (démo) |
| **2** | Comptes, collection, wantlist, notes, filtres | ✅ Fait (démo) |
| **3** | Suppression de Sales et des prix ; étape username ; profil enrichi (photo, public / privé, partage) | ✅ Fait (démo) |
| **4** | Playlists créées dans Moodio + lecteur YouTube intégré | ✅ Fait (démo) |
| **4 bis** | **Mise en ligne et serveur** ([03_Mise_en_ligne_Serveur.md](03_Mise_en_ligne_Serveur.md)). Passe 1 : démo en ligne. Passe 2A : API Node.js, MySQL 8.4, vrais comptes sur invitation. Passe 2B : e-mails, Discogs, YouTube, Google | Passe 1 : ✅ en ligne sur `moodio.edwrd.fr`. Passe 2A : ✅ en ligne. Passe 2B : en attente des clés |
| **5** | **5A** : import rekordbox XML, BPM et tonalité, filtres et tris, correction à la main, vinyles retrouvés. **5B** : import de playlist YouTube (clé d'API), « Analyser la playlist » : vinyles (Discogs), BPM et tonalité (GetSongBPM) | 5A : ✅ fait. 5B : ✅ fait |
| **6** | Social : recherche d'utilisateurs, profil public, abonnements, suivre / copier une playlist | ✅ Fait (démo et API) |
| **7** | Catalogue Discogs (recherche, fiches, pochettes) et import Discogs vers la collection et la wantlist | ✅ Fait (API) : listes publiques, par nom d'utilisateur Discogs, sans écran de prévisualisation. Listes privées (OAuth) : plus tard |
| **8** | Propositions de la section 6, selon les priorités | Smart playlist, lecture aléatoire, compteur d'abonnés, playlists collaboratives : ✅ faits (démo et API). Le reste : à faire |

---

## 9. Sources

**Catalogue et imports**
- [Documentation de l'API Discogs](https://www.discogs.com/developers)
- [Conditions d'utilisation de l'API Discogs](https://support.discogs.com/hc/en-us/articles/360009334593)
- [MusicBrainz API](https://musicbrainz.org/doc/MusicBrainz_API)
- [Format XML de rekordbox (documentation pyrekordbox)](https://pyrekordbox.readthedocs.io/en/latest/formats/xml.html)
- [rekordbox for Developers](https://rekordbox.com/en/support/developer.php)

**Écoute et YouTube**
- [YouTube IFrame Player API](https://developers.google.com/youtube/iframe_api_reference)
- [API YouTube Data — coût des requêtes](https://developers.google.com/youtube/v3/determine_quota_cost)
- [Spotify Web Playback SDK](https://developer.spotify.com/documentation/web-playback-sdk)

**BPM et tonalité**
- [API Deezer — conditions d'utilisation](https://developers.deezer.com/termsofuse) (raison de son abandon)
- [GetSongBPM API](https://getsongbpm.com/api)
- [MetaBrainz — mise à jour après l'annonce de Spotify](https://blog.metabrainz.org/?p=12333)
- [Fin de Spotify Audio Features (retour d'expérience)](https://dev.to/birrings/spotifys-audiofeatures-api-died-in-2024-heres-what-i-built-to-replace-it-3dn3)

**Social, partage et authentification**
- [Supabase auto-hébergé — configuration minimale](https://supabase.com/docs/guides/self-hosting/docker) (solution non retenue)
- [Web Share API (MDN)](https://developer.mozilla.org/fr/docs/Web/API/Navigator/share)
