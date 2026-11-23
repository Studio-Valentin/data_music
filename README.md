# Data Music

Site web réalisé avec **Vite + React**, animations **GSAP**, bilingue **FR / EN**.

## Démarrer

```bash
npm install     # installe les dépendances (une seule fois)
npm run dev     # lance le site en local
```

Grâce à l'option `--host`, le terminal affiche deux adresses :
- `Local` → pour l'ordinateur
- `Network` → à ouvrir sur un téléphone connecté au **même Wi-Fi**

Autres commandes : `npm run build` (version finale dans `dist/`), `npm run preview` (tester cette version).

## Organisation des fichiers

```
src/
├── main.jsx              Point d'entrée (branche React dans la page)
├── App.jsx               En-tête commun + choix de la page selon l'URL
├── animations/
│   ├── gsapSetup.js      Configuration centrale de GSAP
│   └── useApparition.js  Animation d'entrée réutilisable (attribut data-anim)
├── components/
│   ├── Header.jsx        Navigation
│   └── LanguageSwitcher.jsx  Boutons FR / EN
├── i18n/
│   ├── index.js          Configuration des traductions
│   └── locales/
│       ├── fr.json       Textes en français (langue par défaut)
│       └── en.json       Textes en anglais
├── pages/
│   ├── Profil.jsx
│   ├── Match.jsx
│   └── Formulaire.jsx
└── styles/index.css      Styles globaux et variables CSS
```

## Règles du projet

- Toutes les animations utilisent **GSAP** (importer depuis `src/animations/gsapSetup.js`).
- Aucun texte en dur dans les pages : utiliser `t('cle')` et ajouter la clé dans `fr.json` **et** `en.json`.
- Code commenté en français, de façon didactique.
