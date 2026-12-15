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

// Polices et jetons du design system d'abord (tout le reste s'en sert),
// puis styles globaux, mise en page, composants.
import './styles/polices.css'
import './styles/tokens.css'
import './styles/index.css'
import './styles/layout.css'
import './styles/composants.css'

import { AuthProvider } from './context/AuthContext.jsx'
import { ListesProvider } from './context/ListesContext.jsx'
import { PlaylistsProvider } from './context/PlaylistsContext.jsx'
import { NotificationsProvider } from './context/NotificationsContext.jsx'
import { LecteurProvider } from './context/LecteurContext.jsx'
import { ConfirmationProvider } from './context/ConfirmationContext.jsx'
import App from './App.jsx'
import { suivreAppareil } from './utils/theme'

// Thème : index.html l'a déjà posé avant l'affichage ; ici on suit en
// plus les bascules clair/sombre de l'appareil quand le choix est « Auto ».
suivreAppareil()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* BrowserRouter gère la navigation entre les pages */}
    <BrowserRouter>
      {/* Les "Providers" partagent des données avec tout le site :
          AuthProvider → l'utilisateur connecté
          ListesProvider → sa collection et sa wantlist (dépend de l'utilisateur,
          d'où son placement À L'INTÉRIEUR de AuthProvider)
          PlaylistsProvider → ses playlists (dépend aussi de l'utilisateur)
          NotificationsProvider → ce qui attend sa réponse (pastille rouge)
          LecteurProvider → le lecteur audio et sa file d'attente
          ConfirmationProvider → la fenêtre « Es-tu sûr ? » (useConfirmation) */}
      <AuthProvider>
        <ListesProvider>
          <PlaylistsProvider>
            <NotificationsProvider>
              <LecteurProvider>
                <ConfirmationProvider>
                  <App />
                </ConfirmationProvider>
              </LecteurProvider>
            </NotificationsProvider>
          </PlaylistsProvider>
        </ListesProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
