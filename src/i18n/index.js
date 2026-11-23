// =============================================================
// i18n/index.js — Configuration des traductions (FR / EN).
//
// Principe : chaque texte du site possède une "clé" (ex. "profil.title").
// Pour chaque langue, un fichier JSON associe cette clé au texte traduit.
// Dans le code, on écrit t('profil.title') au lieu du texte en dur :
// le bon texte s'affiche automatiquement selon la langue choisie.
//
// 👉 Pour modifier un texte : éditez simplement locales/fr.json ou locales/en.json
// 👉 Pour ajouter un texte : ajoutez la même clé dans LES DEUX fichiers.
// =============================================================
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

import fr from './locales/fr.json'
import en from './locales/en.json'

// Langues proposées sur le site
export const LANGUES = ['fr', 'en']

// On retient le choix de l'utilisateur dans le navigateur (localStorage)
// pour qu'il retrouve sa langue lors de sa prochaine visite.
const CLE_STOCKAGE = 'langue'

function langueDeDepart() {
  try {
    const sauvegardee = localStorage.getItem(CLE_STOCKAGE)
    if (LANGUES.includes(sauvegardee)) return sauvegardee
  } catch {
    // localStorage peut être bloqué (navigation privée) : on ignore.
  }
  return 'fr' // Français par défaut, comme demandé dans le cahier des charges
}

i18n.use(initReactI18next).init({
  resources: {
    fr: { translation: fr },
    en: { translation: en },
  },
  lng: langueDeDepart(),
  fallbackLng: 'fr', // si une traduction anglaise manque, on affiche le français
  interpolation: {
    escapeValue: false, // React protège déjà le contenu, inutile de le refaire
  },
})

// À chaque changement de langue : on mémorise le choix
// et on met à jour l'attribut lang de la balise <html> (bon pour l'accessibilité).
i18n.on('languageChanged', (langue) => {
  document.documentElement.lang = langue
  try {
    localStorage.setItem(CLE_STOCKAGE, langue)
  } catch {
    // ignoré si le stockage est indisponible
  }
})
document.documentElement.lang = i18n.language

export default i18n
