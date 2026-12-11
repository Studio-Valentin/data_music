// =============================================================
// i18n/index.js — Configuration des traductions (FR / EN).
//
// Principe : chaque texte du site possède une "clé" (ex. "nav.profil").
// Pour chaque langue, un fichier JSON associe cette clé au texte traduit.
// Dans le code, on écrit t('nav.profil') au lieu du texte en dur :
// le bon texte s'affiche automatiquement selon la langue détectée.
//
// 👉 Pour modifier un texte : éditez simplement locales/fr.json ou locales/en.json
// 👉 Pour ajouter un texte : ajoutez la même clé dans LES DEUX fichiers.
// =============================================================
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

import fr from './locales/fr.json'
import en from './locales/en.json'

// Langues du site
export const LANGUES = ['fr', 'en']

// La langue n'est pas choisie par l'utilisateur : elle dépend d'où il se
// connecte. Français depuis la France, anglais depuis ailleurs.
// On le devine avec le FUSEAU HORAIRE de l'appareil (réglé automatiquement
// par le téléphone ou l'ordinateur selon le lieu) : rien n'est envoyé à un
// service extérieur, contrairement à une localisation par adresse IP.
// Liste : la métropole et l'outre-mer français.
const FUSEAUX_FRANCE = [
  'Europe/Paris',
  'America/Guadeloupe', 'America/Martinique', 'America/Cayenne', 'America/Miquelon',
  'America/St_Barthelemy', 'America/Marigot',
  'Indian/Reunion', 'Indian/Mayotte', 'Indian/Kerguelen',
  'Pacific/Noumea', 'Pacific/Tahiti', 'Pacific/Marquesas', 'Pacific/Gambier', 'Pacific/Wallis',
]

function langueDeDepart() {
  try {
    const fuseau = Intl.DateTimeFormat().resolvedOptions().timeZone
    return FUSEAUX_FRANCE.includes(fuseau) ? 'fr' : 'en'
  } catch {
    return 'fr' // navigateur très ancien : français, la langue principale du site
  }
}

// L'ancien sélecteur FR / EN mémorisait un choix dans le navigateur : on
// l'efface pour qu'il ne prenne plus le pas sur la détection.
try {
  localStorage.removeItem('langue')
} catch {
  // localStorage peut être bloqué (navigation privée) : rien à effacer.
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

// L'attribut lang de la balise <html> suit la langue (lecteurs d'écran,
// césure, correcteurs).
i18n.on('languageChanged', (langue) => {
  document.documentElement.lang = langue
})
document.documentElement.lang = i18n.language

export default i18n
