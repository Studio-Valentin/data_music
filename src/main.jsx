// =============================================================
// main.jsx — Le tout premier fichier JavaScript exécuté.
// Son rôle : "brancher" l'application React dans la page HTML.
// =============================================================
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'

// On charge la configuration des traductions AVANT l'application,
// pour que les textes soient prêts dès le premier affichage.
import './i18n'

// Styles globaux (couleurs, typographie, mise en page de base)
import './styles/index.css'

import App from './App.jsx'

// On cherche la <div id="root"> de index.html et on y affiche <App />.
createRoot(document.getElementById('root')).render(
  // StrictMode : mode "vigilant" de React qui signale les erreurs en développement.
  <StrictMode>
    {/* BrowserRouter gère la navigation entre les pages (les URL /profil, /match...). */}
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
