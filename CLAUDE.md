# Moodio — consignes pour Claude Code

## Projet
Vite + React, bilingue FR / EN. Voir `README.md` et respecter `01_Configuration_Technique.md`.
Travailler sur une branche puis ouvrir une Pull Request : fusionner dans `main` met le site en ligne.

## Interface
- Suivre `design/DESIGN.md`. Les valeurs (couleurs, polices, espacements) viennent de `design/tokens.css`.
- `design/components.css` et `design/reference.html` sont une référence visuelle : les adapter dans `src/styles/` et `src/components/`, sans les importer tels quels.
- Les variables `--color-*`, l'accent violet et la police système de `src/styles/index.css` sont à remplacer par les jetons `--mo-*`, progressivement : jetons d'abord, puis les boutons.
- Animations : la règle du projet (GSAP) prime. Les transitions CSS du kit ne sont qu'indicatives.
- Textes : passer par `src/i18n/locales/` (FR et EN). Les libellés du kit sont des exemples.
- Icônes : Lucide n'est pas installée et `src/components/Icone.jsx` couvre le lecteur. Demander avant d'ajouter la dépendance.
- En-tête, navigation et lecteur existent dans le code, mais leur nouveau design n'est pas défini : demander avant de les redessiner.
