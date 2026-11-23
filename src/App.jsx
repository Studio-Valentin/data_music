// =============================================================
// App.jsx — La "coquille" du site.
// Elle contient ce qui est commun à toutes les pages (l'en-tête)
// et décide quelle page afficher selon l'adresse (URL).
// =============================================================
import { Routes, Route, Navigate } from 'react-router-dom'

import Header from './components/Header.jsx'
import Profil from './pages/Profil.jsx'
import Match from './pages/Match.jsx'
import Formulaire from './pages/Formulaire.jsx'

export default function App() {
  return (
    <>
      {/* L'en-tête (navigation + choix de langue) reste visible partout */}
      <Header />

      {/* <main> : zone où s'affiche le contenu de la page courante */}
      <main className="page-container">
        {/* <Routes> = table de correspondance "adresse → page" */}
        <Routes>
          {/* Arriver sur "/" redirige automatiquement vers la page Profil */}
          <Route path="/" element={<Navigate to="/profil" replace />} />
          <Route path="/profil" element={<Profil />} />
          <Route path="/match" element={<Match />} />
          <Route path="/formulaire" element={<Formulaire />} />
          {/* Toute adresse inconnue renvoie aussi vers Profil */}
          <Route path="*" element={<Navigate to="/profil" replace />} />
        </Routes>
      </main>
    </>
  )
}
