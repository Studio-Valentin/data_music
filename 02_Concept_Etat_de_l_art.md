# Concept et état de l'art — Data Music

> Document de référence du projet. Il décrit **ce que fait la plateforme** (concept, fonctionnalités, parcours) et **avec quelles technologies** on peut la construire (état de l'art).
> Cadre : **prototype / portfolio**. On utilise de vraies données quand c'est possible (Discogs, YouTube) et des données simulées quand aucune source publique n'existe (boutiques en ligne).

> ⚠️ Les détails techniques des API (limites, adresses d'accès) évoluent. Ils sont à revérifier dans la documentation officielle au moment du développement.

---

## Petit lexique

| Terme | Explication simple |
|---|---|
| **API** | « Guichet » qu'un service (Discogs, YouTube…) met à disposition pour que d'autres sites récupèrent ses données de façon automatique. |
| **Endpoint** | Une adresse précise de ce guichet, qui renvoie un type de donnée (ex. `/releases/123` → la fiche du disque n°123). |
| **Quota / limite de requêtes** | Nombre maximum de questions qu'on a le droit de poser à une API sur une période donnée. |
| **OAuth** | Système qui permet de se connecter « avec Google » (ou autre) sans créer de nouveau mot de passe. |
| **Cache** | Mémoire temporaire : on garde une réponse déjà reçue pour ne pas redemander la même chose à l'API. |
| **Scraping** | Lire automatiquement le contenu HTML d'un site qui n'a pas d'API. Technique fragile, et souvent interdite par les conditions d'utilisation. |
| **Release** | Terme Discogs : une édition précise d'un disque (pays, année, pressage, format). |
| **Wantlist** | Liste des disques qu'on n'a pas encore mais qu'on aimerait acheter. |

---

## 1. Vision et pitch

**Data Music est le compagnon du digger de vinyles : chercher un disque, gérer sa collection et sa wantlist, et trouver chez quels revendeurs acheter le plus de disques désirés en une seule commande.**

**Pour qui ?** Collectionneurs, DJ et « diggers », c'est-à-dire les amateurs qui fouillent les bacs à la recherche de disques précis.

**Quel problème ?**
- Les informations sont dispersées : la base de données est sur Discogs, les stocks sont répartis entre de nombreuses boutiques (HHV, Decks, Juno…).
- Une wantlist reste souvent une simple liste. La transformer en achats groupés, pour économiser les frais de port, demande beaucoup de recherches manuelles.
- Les découvertes musicales se font souvent ailleurs (playlists YouTube), et il est fastidieux de retrouver les vinyles correspondants.

**Positionnement par rapport aux sites d'inspiration :**
- **Discogs** fait office de base de données collaborative et de marketplace entre particuliers et vendeurs.
- **HHV, Decks, Juno, Deejay, Coldcuts Hot Wax** sont des boutiques en ligne, avec leur propre stock.
- **Beatport** vend de la musique numérique (fichiers pour DJ), pas de vinyles.
- **Data Music** se place **au-dessus** de ces sources : il ne vend rien, il **rassemble** les informations et **oriente** vers les revendeurs.

---

## 2. Fonctionnalités

Chaque fonctionnalité est décrite par une *user story* (« En tant que… je veux… afin de… ») et par les données affichées.

### 2.1 Compte et connexion
> En tant que visiteur, je veux créer un compte afin de sauvegarder ma collection et ma wantlist.

- La **recherche et les fiches** (disque, artiste, label) sont **publiques**.
- Le **profil**, la **collection**, la **wantlist** et la page **Sales** demandent d'être **connecté**.
- Inscription par **email + mot de passe** (avec confirmation de l'email), ou connexion via un **compte de messagerie** : « Continuer avec Google / Apple / Microsoft » (OAuth).
- Mot de passe oublié, déconnexion, suppression du compte.

### 2.2 Recherche
> En tant qu'utilisateur, je veux chercher un disque par titre, artiste, label ou référence afin de le trouver rapidement.

- Barre de recherche présente sur toutes les pages, avec **autocomplétion** (suggestions pendant la frappe).
- Résultats sous forme de cartes : pochette, titre, artiste, label, année, format.

### 2.3 Fiche disque
> En tant qu'utilisateur, je veux voir toutes les informations essentielles d'un disque afin de savoir si c'est la bonne édition.

Données affichées :
- Photo(s) de la pochette
- Titre, artiste, label, pays, année
- Format (LP, 12", 7", EP…)
- Liste des morceaux (tracklist)
- Genre et style
- **Prix : le plus bas, le médian et le plus haut** (voir la limite en 5.3)
- Boutons **« Ajouter à la collection »** et **« Ajouter à la wantlist »**, qui deviennent « Retirer » si le disque est déjà dans la liste
- L'artiste et le label sont des **liens vers leurs fiches**
- Sous la fiche : **la liste des revendeurs** (voir 2.8)

### 2.4 Fiche artiste et fiche label
> En tant qu'utilisateur, je veux voir la discographie d'un artiste ou le catalogue d'un label afin de découvrir d'autres disques.

- Informations principales : nom, image, description, liens externes.
- **Discographie** : la liste des disques sortis par l'artiste ou le label.
- Filtres et tri : par année, par format.
- Chaque disque mène à sa fiche, et peut être ajouté directement à la collection ou à la wantlist.

### 2.5 Profil : collection et wantlist
> En tant qu'utilisateur connecté, je veux gérer la liste des vinyles que je possède et celle des vinyles que je cherche.

- Deux listes : **Collection** (ce que je possède) et **Wantlist** (ce que je cherche).
- Ajout depuis la fiche disque (ou depuis une fiche artiste/label).
- **Suppression** d'une référence depuis le profil ou depuis la fiche.
- Possibilité de déplacer un disque de la wantlist vers la collection (« Je l'ai acheté ! »).

### 2.6 Notation
> En tant qu'utilisateur, je veux noter un disque de 1 à 5 étoiles afin de garder une trace de mes préférences.

- Note personnelle, visible dans la collection.
- Possibilité de trier sa collection par note.

### 2.7 Filtres
> En tant qu'utilisateur, je veux filtrer les disques afin de réduire une liste trop longue.

- Filtres disponibles : **format, artiste, label, pays, année (ou période), genre, style**.
- Utilisables dans les résultats de recherche, dans la collection et dans la wantlist.

### 2.8 Revendeurs sous la fiche disque
> En tant qu'utilisateur, je veux voir qui vend ce disque et à quel prix afin de choisir où l'acheter.

Pour chaque revendeur :
- Nom, note (réputation), pays
- **Nombre de références en stock**
- Lien vers sa boutique ou sa page marketplace

Pour chaque annonce :
- Titre du disque, artiste, année, pays, label
- Prix et frais d'expédition

### 2.9 Page Sales
> En tant qu'utilisateur connecté, je veux voir les revendeurs qui ont le plus de disques de ma wantlist afin de grouper mes achats.

- Classement des revendeurs selon le **nombre de références de ma wantlist** qu'ils ont en stock.
- Pour chaque revendeur : le nombre de disques trouvés, leur prix total, les frais de port, le pays.
- En dépliant un revendeur : la liste des disques de ma wantlist qu'il propose.

### 2.10 Import rapide dans les listes
> En tant qu'utilisateur connecté, je veux ajouter beaucoup de références d'un coup afin de ne pas tout saisir à la main.

Sur la **Collection** comme sur la **Wantlist**, un bouton **« Importer »** propose deux sources :
- **Discogs** : on colle le lien de sa wantlist (ou de sa collection) Discogs.
- **YouTube** : on colle le lien d'une playlist. La plateforme repère les morceaux qui existent en vinyle et propose les disques correspondants.

Dans les deux cas :
1. Un **écran de prévisualisation** liste les références trouvées.
2. L'utilisateur coche ou décoche chaque ligne. Pour YouTube, il valide les correspondances incertaines (ex. « Ce morceau correspond-il bien à ce disque ? »).
3. La sélection est ajoutée à **la liste d'où l'import a été lancé**.
4. Les doublons sont ignorés automatiquement.

---

## 3. Parcours utilisateur et arborescence

### 3.1 Plan du site

```
Data Music
├── Accueil / Recherche ............... public
├── Fiche disque ...................... public (boutons « Ajouter » → connexion requise)
│     └── Revendeurs (sous la fiche)
├── Fiche artiste ..................... public
├── Fiche label ....................... public
├── Connexion / Inscription ........... public
├── Profil ............................ connecté
│     ├── Collection  [Importer]
│     └── Wantlist    [Importer]
└── Sales ............................. connecté
```

Un visiteur non connecté qui clique sur « Ajouter à la collection » est invité à se connecter, puis ramené sur la fiche.

### 3.2 Parcours principal

```
[Recherche] → [Fiche disque] ─┬→ [Fiche artiste / label] → [autre fiche disque]
                              │
                              └→ « Ajouter à la wantlist » → [Profil › Wantlist] → [Sales]
                                                                                    │
                                                          lien vers la boutique ◄───┘
```

### 3.3 Parcours d'import

```
[Profil › Wantlist] → « Importer » → choix Discogs / YouTube → coller le lien
      → [Prévisualisation : cocher / valider] → « Ajouter » → liste mise à jour
```

### 3.4 Correspondance avec le code existant

À appliquer lors de la phase de développement (rien n'est modifié à ce stade) :

| Existant | Évolution |
|---|---|
| `src/pages/Profil.jsx` | Conservé, accueille Collection et Wantlist |
| `src/pages/Match.jsx` | Renommé en `Sales.jsx`, route `/sales`, clés de traduction mises à jour |
| `src/pages/Formulaire.jsx` | Supprimé, avec sa route et ses traductions |
| — | Pages à créer : Recherche, Fiche disque, Fiche artiste, Fiche label, Connexion |

---

## 4. Modèle de données (simplifié)

Un « modèle de données » décrit les informations que la plateforme stocke et comment elles sont reliées.

| Entité | Informations principales |
|---|---|
| **Utilisateur** | id, email, fournisseur de connexion (email, Google, Apple, Microsoft), langue, date d'inscription |
| **Disque** (release Discogs) | id Discogs, titre, format, pays, année, genres, styles, pochettes, prix bas / médian / haut calculés |
| **Artiste** | id Discogs, nom, image, description |
| **Label** | id Discogs, nom, image, description |
| **Morceau** | position (A1, B2…), titre, durée — rattaché à un disque |
| **EntréeCollection** | utilisateur, disque, note (1 à 5), date d'ajout |
| **EntréeWantlist** | utilisateur, disque, date d'ajout |
| **Import** | utilisateur, liste cible, source (Discogs ou YouTube), lien, statut, date |
| **Revendeur** | nom, note, pays, lien, nombre de références en stock, source (Discogs ou simulée) |
| **Annonce** | revendeur, disque, prix, devise, frais de port, état du disque |

Relations :
- Un **disque** a un ou plusieurs **artistes**, un ou plusieurs **labels**, et plusieurs **morceaux**.
- Un **utilisateur** a plusieurs entrées dans sa **collection** et dans sa **wantlist**.
- Un **revendeur** a plusieurs **annonces** ; chaque annonce concerne un **disque**.
- La page **Sales** croise : wantlist de l'utilisateur × annonces × revendeurs.

---

## 5. État de l'art

### 5.1 Plateformes existantes (benchmark)

| Plateforme | Type | Catalogue | Recherche & filtres | Wantlist | Multi-vendeurs | Extraits audio | À retenir |
|---|---|---|---|---|---|---|---|
| **Discogs** | Base de données collaborative + marketplace | Le plus vaste (toutes éditions, tous pays) | Très riches (format, pays, année, genre, style, label) | Oui, + collection et notes | Oui (des milliers de vendeurs) | Via vidéos YouTube liées | La référence des données ; UX dense et peu lisible |
| **HHV** | Boutique (Allemagne) | Large, orienté hip-hop, électro, soul | Filtres par genre, format, nouveautés | Liste de souhaits | Non | Oui | Mise en avant visuelle soignée |
| **Decks.de** | Boutique (Allemagne) | Musique électronique | Par genre et nouveautés | Liste de souhaits | Non | Oui | Écoute rapide des extraits, pensée pour les DJ |
| **Juno Records** | Boutique (Royaume-Uni) | Très large, surtout électronique | Filtres par genre, format, date | Liste de souhaits | Non | Oui | Programme d'affiliation |
| **Deejay.de** | Boutique (Allemagne) | Musique électronique | Par genre | Liste de souhaits | Non | Oui | Navigation pensée pour l'écoute en série |
| **Coldcuts Hot Wax** | Disquaire indépendant (Royaume-Uni) | Sélection pointue | Basique | — | Non | Oui | Curation, ton « disquaire » |
| **Beatport** | Vente numérique pour DJ | Fichiers audio, pas de vinyles | Très riches (BPM, tonalité, genre) | Oui | Non | Oui | Filtres DJ (BPM, tonalité) à imiter |

**Points forts à reprendre :** la richesse des données Discogs, l'écoute rapide des boutiques électro, les filtres avancés de Beatport.

**Manques à combler :** aucune plateforme ne compare **plusieurs boutiques** pour **toute une wantlist**, et aucune n'importe une **playlist YouTube**.

### 5.2 Outils existants autour de la wantlist

Ce que fait déjà la concurrence, à connaître pour se différencier :

- **Wantlister** (racheté par Discogs en 2024) : alertes de disponibilité, et fonction « More from this seller » qui montre les autres disques de la wantlist chez un même vendeur.
- **Discogs TopTool** (extension Firefox) : fonction « Smart Buy », qui trouve les vendeurs proposant plusieurs disques d'une wantlist. C'est le **concurrent le plus direct de la page Sales**, mais il reste limité à Discogs et demande d'installer une extension.
- **Discogs Enhancer** (extension Chrome) : outils pratiques pour les acheteurs (comparaison de prix, filtres vendeurs).
- **discogs_alert** (outil Python) : alertes quand un disque de la wantlist est mis en vente.
- **Discogs « Shop your wantlist »** : fonction native qui liste les annonces correspondant à la wantlist.

**Différenciation de Data Music :** une interface claire et visuelle, plusieurs sources de revendeurs, et l'import depuis YouTube.

### 5.3 Sources de données musicales

#### API Discogs (source principale)
Elle sert pour la recherche, les fiches, les imports de wantlist et de collection.

| Besoin | Endpoint |
|---|---|
| Recherche | `/database/search` (authentification obligatoire), filtres `type`, `format`, `genre`, `style`, `country`, `year`, `label`… |
| Fiche disque | `/releases/{id}` |
| Fiche artiste + discographie | `/artists/{id}` et `/artists/{id}/releases` (paginée) |
| Fiche label + catalogue | `/labels/{id}` et `/labels/{id}/releases` (paginée) |
| Import wantlist | `/users/{nom}/wants` |
| Import collection | `/users/{nom}/collection/folders/0/releases` |
| Stock d'un vendeur | `/users/{nom}/inventory` (donne aussi le nombre total de références en stock) |
| Statistiques de vente | `/marketplace/stats/{release_id}` (nombre en vente, prix le plus bas) |

Contraintes :
- Limite d'environ **60 requêtes par minute** avec authentification (jeton personnel ou OAuth), d'où l'importance du **cache**.
- Les **images** ne sont accessibles qu'avec authentification.
- **Import Discogs :** le lien collé contient le nom d'utilisateur, ce qui permet d'appeler `/users/{nom}/wants`. Cela ne fonctionne que si la liste est **publique**. Sinon, il faut une connexion OAuth Discogs.
- **Limite clé :** il n'existe **pas d'endpoint qui liste toutes les annonces d'un disque**. On a seulement les statistiques globales (`/marketplace/stats`) et le stock d'**un vendeur donné** (`/inventory`).
- **Prix bas / médian / haut :** l'API fournit le prix le plus bas actuellement en vente. Le médian et le plus haut affichés sur discogs.com viennent de l'**historique des ventes**, qui n'est **pas exposé** par l'API publique.
  - Solution pour le prototype : calculer les trois valeurs à partir des **annonces connues** (stock des vendeurs suivis + données simulées).
  - L'interface précise qu'il s'agit des « prix des annonces en cours ».
- Attribution obligatoire : afficher « Data provided by Discogs » selon les conditions d'utilisation de l'API.
- Alternative : Discogs publie chaque mois un **export complet de sa base** (licence CC0, libre d'usage). Utile pour une recherche hors ligne, mais lourd à mettre en place pour un prototype.

#### MusicBrainz et Cover Art Archive
- Base musicale **ouverte et gratuite**, avec les pochettes via Cover Art Archive.
- Limite d'environ **1 requête par seconde**.
- Moins complète que Discogs sur les pressages vinyles, mais utile en **complément** (ex. pour aider à identifier un morceau lors d'un import YouTube).

#### API YouTube Data v3
- `playlistItems.list` récupère les vidéos d'une playlist, jusqu'à 50 par page.
- Chaque appel coûte **1 unité**, sur un quota gratuit de **10 000 unités par jour**. Largement suffisant pour un prototype.
- On obtient les **titres des vidéos** (et le nom de la chaîne), qu'il faut ensuite interpréter (voir 5.5).

#### Pistes futures
- **Spotify** et **Bandcamp** comme sources d'import supplémentaires : playlists Spotify, collection Bandcamp.

### 5.4 Données revendeurs : ce qui est faisable

| Source | Accès | Faisabilité |
|---|---|---|
| Vendeurs Discogs | API (`/inventory`, `/marketplace/stats`) | ✅ Oui, pour des vendeurs connus à l'avance |
| HHV, Decks, Deejay, Coldcuts | Pas d'API publique | ❌ Scraping seulement (fragile, contraire aux conditions d'utilisation) |
| Juno | Programme d'affiliation (liens trackés), pas de flux produit documenté | ⚠️ Liens oui, stocks non |

**Recommandation pour le prototype :**
1. Une **liste de vendeurs Discogs choisis à l'avance** (ex. une vingtaine de vendeurs réputés). On interroge leur stock via l'API et on le **met en cache**.
2. Un **jeu de données simulé** (fichier JSON) pour les boutiques HHV, Decks, Juno, etc., afin de montrer l'expérience complète.
3. Une **mention claire dans l'interface** (« données de démonstration ») : c'est honnête et parfaitement acceptable pour un portfolio.

### 5.5 Rapprochement YouTube → vinyle (matching)

Le défi : un titre de vidéo comme `Daft Punk - Around The World (Official Video) [HD]` doit devenir un disque Discogs précis.

**Pipeline proposé :**
1. **Récupérer** les titres des vidéos de la playlist (API YouTube).
2. **Nettoyer** : retirer « Official Video », « [HD] », « (Lyrics) », « Remastered », etc.
3. **Découper** en artiste et titre, sur le modèle « Artiste - Titre ».
4. **Chercher** sur Discogs : `/database/search?artist=…&track=…&format=Vinyl`.
5. **Calculer un score de similarité** entre le titre trouvé et le titre cherché, avec Fuse.js (bibliothèque de recherche approximative) ou la distance de Levenshtein (nombre de lettres à changer pour passer d'un mot à l'autre).
6. **Faire valider par l'utilisateur** :
   - score élevé → pré-coché ;
   - score moyen → « À vérifier » ;
   - aucun résultat → « Non trouvé en vinyle ».

**Approches avancées** (non retenues pour le prototype) :
- **Empreinte audio** (AcoustID / Chromaprint) : reconnaît le morceau à partir du son, mais demande de traiter l'audio.
- **Modèle de langage (LLM)** pour interpréter les titres compliqués : efficace, mais ajoute un coût et une dépendance.

### 5.6 Authentification (connexion des utilisateurs)

**Ce qu'on attend d'un service de connexion :**
- Inscription email + mot de passe, avec **confirmation de l'email**.
- **Mot de passe oublié**.
- Connexion **OAuth** : « Continuer avec Google / Apple / Microsoft ».
- En option, le **lien magique** : connexion par un simple lien reçu par email, sans mot de passe.

| Service | Points forts | Points faibles |
|---|---|---|
| **Supabase Auth** ⭐ | Intégré à la base de données Supabase, gratuit pour un prototype, OAuth et lien magique inclus | Moins de composants d'interface prêts à l'emploi |
| Firebase Auth | Très répandu, bien documenté | Base de données NoSQL moins adaptée aux relations entre listes |
| Clerk | Composants d'interface prêts (formulaires de connexion) | Service séparé de la base de données |
| Auth0 | Très complet, pensé pour l'entreprise | Plus complexe, surdimensionné pour un prototype |

**Recommandation : Supabase Auth.**

**Côté React :** une **route protégée** (un composant qui vérifie si l'utilisateur est connecté, sinon le renvoie vers la page Connexion) entoure les pages Profil et Sales.

**RGPD :** conserver un minimum de données, permettre la suppression du compte. Les mots de passe ne sont jamais stockés en clair : le service d'authentification s'en charge.

### 5.7 Stack technique recommandée

| Couche | Choix | Rôle |
|---|---|---|
| Interface | **Vite + React** (en place) | Construction des pages |
| Animations | **GSAP** (en place) | Transitions et interactions |
| Traductions | **react-i18next** (en place) | Français / anglais |
| Navigation | **React Router** (en place) | Adresses des pages |
| Chargement des données | **TanStack Query** | Appels aux API, cache, états « chargement » et « erreur » |
| Backend | **Supabase** (Auth + base Postgres + Edge Functions) | Comptes, listes, et fonctions serveur qui appellent Discogs et YouTube |
| Recherche avancée (option) | Meilisearch, Typesense ou Algolia | Recherche instantanée dans de grosses collections |
| Hébergement | **Vercel** ou **Netlify** | Mise en ligne gratuite du site |

**Pourquoi un backend est-il obligatoire ?**
- Les **clés d'API** Discogs et YouTube ne doivent jamais être visibles dans le code du navigateur, sinon n'importe qui peut les copier.
- Il faut **respecter les limites de requêtes** et **mettre en cache** les réponses.

Les **Edge Functions** de Supabase (petites fonctions exécutées sur un serveur) jouent ce rôle d'intermédiaire.

---

## 6. Fonctionnalités proposées en plus

| Idée | Intérêt |
|---|---|
| **Optimiseur de panier** | Aller plus loin que Sales : trouver la combinaison avec le moins de vendeurs pour le plus de disques, **frais de port inclus**. |
| **Alertes prix et disponibilité** | Être prévenu quand un disque de la wantlist apparaît ou passe sous un prix choisi. |
| **Valeur de la collection** | Estimation basée sur les prix médians. |
| **Lecteur intégré** | Extraits audio ou vidéos YouTube directement sur la fiche disque. |
| **État du disque** | Afficher l'état selon l'échelle Goldmine (M, NM, VG+, VG…) dans les annonces, avec un filtre. |
| **Filtre « livre dans mon pays »** et **conversion de devise** | Comparer les prix réellement payés. |
| **Recherches sauvegardées** | Retrouver ses recherches fréquentes, avec un historique. |
| **Scan de code-barres** (mobile) | Ajouter un disque à sa collection en scannant la pochette chez un disquaire. |
| **Profils publics et partage** | Partager sa wantlist (ex. pour un cadeau). |
| **Export CSV** | Récupérer ses listes dans un tableur. |
| **Mode sombre** | Déjà prévu dans le CSS. |
| **Accessibilité** | Contrastes, navigation au clavier, respect de `prefers-reduced-motion` (déjà géré par `useApparition`). |

---

## 7. Risques et contraintes

| Risque | Conséquence | Parade |
|---|---|---|
| Limites de requêtes Discogs | Site lent ou bloqué temporairement | Cache systématique, chargement progressif |
| Données revendeurs incomplètes | Page Sales partielle | Vendeurs Discogs choisis + données simulées, clairement signalées |
| Qualité du matching YouTube | Mauvais disques proposés | Score de confiance + validation par l'utilisateur |
| Conditions d'utilisation des API | Retrait de l'accès | Attribution « Data provided by Discogs », pas de scraping |
| Wantlist Discogs privée | Import impossible | Message explicite + option de connexion OAuth Discogs |
| Données personnelles (RGPD) | Obligations légales | Données minimales, suppression du compte, service d'authentification reconnu |

---

## 8. Feuille de route

| Étape | Contenu | Résultat visible |
|---|---|---|
| **1** | Recherche, fiche disque, fiches artiste et label (API Discogs via une Edge Function) | On peut explorer le catalogue |
| **2** | Authentification (email + mot de passe, OAuth), profil, collection, wantlist, notes (Supabase) | On peut gérer ses listes |
| **3** | Bouton « Importer » dans les listes : source Discogs, avec prévisualisation | Import de sa wantlist en quelques secondes |
| **4** | Revendeurs sous la fiche disque + page Sales (vendeurs Discogs + données simulées) | On sait où acheter |
| **5** | Bouton « Importer » : source YouTube, avec validation des correspondances | De la playlist aux vinyles |
| **6** | Fonctionnalités de la section 6, selon les priorités | Enrichissement |

---

## 9. Sources

- [Conditions d'utilisation de l'API Discogs](https://support.discogs.com/hc/en-us/articles/360009334593)
- [Documentation de l'API Discogs](https://www.discogs.com/developers)
- [Spécification de l'API Discogs Marketplace (apis.io)](https://apis.io/apis/discogs/discogs-marketplace-api/)
- [API YouTube Data — coût des requêtes](https://developers.google.com/youtube/v3/determine_quota_cost)
- [Fonctionnement de Wantlister (support Discogs)](https://support.discogs.com/hc/fr/articles/26355982507149-Comment-fonctionne-la-Wantlister)
- [Rachat de Wantlister par Discogs](https://radiox.cms.socastsrm.com/2024/06/05/discogs-knows-your-wantlist-needs-uncluttering-acquires-wantlister/)
- [Discogs TopTool (Firefox)](https://addons.mozilla.org/cs/firefox/addon/discogs-toptool/)
- [Discogs Enhancer (Chrome)](https://chromewebstore.google.com/detail/fljfmblajgejeicncojogelbkhbobejn)
- [discogs_alert (PyPI)](https://pypi.org/project/discogs_alert)
- [Programme d'affiliation Juno Records](https://affiliate.juno.co.uk)
- [MusicBrainz API](https://musicbrainz.org/doc/MusicBrainz_API)
- [Supabase Auth](https://supabase.com/docs/guides/auth)
