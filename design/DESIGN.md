# Moodio — règles de design

Direction « B3-NB » : noir et blanc, une seule couleur d'accent, beaucoup d'air.

## Fichiers de ce dossier
| Fichier | Rôle |
|---|---|
| `tokens.css` | Couleurs (clair et sombre), typographie, espacements, rayons, ombres. **Fait foi pour les valeurs.** |
| `components.css` | Composants et leurs états. **Fait foi pour l'apparence.** |
| `reference.html` | Tous les composants rendus, à ouvrir dans un navigateur. |
| `logo.svg` | Logo vectorisé (remplissage `#111111` : passer en `currentColor` pour le thème sombre). |

Ces fichiers sont une référence visuelle, pas le code final : reprendre les composants avec le framework et les conventions du dépôt.

## Règles
1. Aucune couleur, taille ou ombre en dur : passer par les jetons.
2. Un seul bouton primaire par vue. Secondaire à côté de lui, tertiaire pour annuler ou fermer.
3. Toute action destructive demande une confirmation.
4. L'accent sert aux signaux : focus, lecture en cours, progression, favori actif, pastille « Nouveau ». Pas de fond large ni de texte courant en accent.
5. Cabin pour les titres, Lato pour le texte, DM Mono pour les BPM, durées et en-têtes de tableau.
6. Pochettes et visuels de playlist toujours carrés (`aspect-ratio: 1`, `object-fit: cover`).
7. Bouton de lecture d'une carte : centré sur le visuel, 64 px, blanc sur voile sombre.

## Typographie
| Usage | Police | Taille / graisse |
|---|---|---|
| Grand titre | Cabin | 40 / 500 |
| H1 | Cabin | 28 / 600 |
| H2 | Cabin | 20 / 600 |
| Titre de carte | Cabin | 16 / 600 |
| Texte | Lato | 15 / 400 |
| Bouton, mise en avant | Lato | 15 / 700 |
| Méta | Lato | 13 / 400 |
| Chiffres | DM Mono | 12 / 400 |

Lato n'est chargée qu'en 400 et 700 : ne pas utiliser 500 ou 600 avec elle.
Héberger les polices avec le projet plutôt que de les appeler chez Google Fonts (RGPD).

## États attendus
Défaut, survol, pressé, focus clavier (contour accent 2 px, décalage 2 px), désactivé, chargement.
Champs : plus erreur (`aria-invalid` et message texte).
Morceaux : sélectionné, en lecture, indisponible.

## Accessibilité
- Contraste du texte : 4,5:1 minimum. Bordures de contrôles et focus : 3:1 minimum.
- L'accent clair `#D84D35` fait 4,17:1 sur blanc : jamais pour du petit texte. Pour les erreurs, `--mo-danger`.
- Une information ne repose pas sur la seule couleur (icône, texte ou graisse en plus).
- Boutons à icône seule : `aria-label` obligatoire.
- Zones tactiles : 44 px minimum sur mobile (les boutons de 32 et 40 px sont à agrandir ou à entourer d'une zone cliquable).
- Respecter `prefers-reduced-motion`.

## Icônes
Bibliothèque [Lucide](https://lucide.dev) (licence ISC), grille 24, trait 1,75.
`search`, `plus`, `play`, `pause`, `heart`, `share`, `list-filter`, `arrow-up-down`, `download` (importer), `ellipsis`, `x`, `check`, `chevron-down`, `user`, `users`, `disc-3`, `list-music`, `trash-2`, `pencil`, `external-link`, `info`, `triangle-alert`, `grip-vertical`, `lock`.

## Données tierces
- Résultats issus de Discogs : mention « Data provided by Discogs. » avec lien, à côté des données. Vérifier les conditions en vigueur.
- YouTube : vérifier les règles avant de recadrer des miniatures 16:9 ou de concevoir le lecteur.

## Non défini (demander avant d'inventer)
- En-tête, navigation, menu mobile, pagination.
- Lecteur audio / vidéo.
- Points de rupture et liste de morceaux sur petit écran.
- Curseur de plage BPM : utiliser un composant accessible existant, avec deux poignées, rail `--mo-line`, plage `--mo-text`.
- Bouton de lecture sur écran tactile : `components.css` contient une proposition (visible, 48 px), non validée.
