// =============================================================
// App.jsx — La "coquille" du site.
// Elle contient ce qui est commun à toutes les pages (en-tête,
// pied de page) et décide quelle page afficher selon l'adresse (URL).
// =============================================================
import { lazy, Suspense, useEffect, useRef } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'

import Header from './components/Header.jsx'
import BarreOnglets from './components/BarreOnglets.jsx'
import PiedDePage from './components/PiedDePage.jsx'
import RouteProtegee from './components/RouteProtegee.jsx'
import Recherche from './pages/Recherche.jsx'
import FicheDisque from './pages/FicheDisque.jsx'
import FicheArtiste from './pages/FicheArtiste.jsx'
import FicheLabel from './pages/FicheLabel.jsx'
import Connexion from './pages/Connexion.jsx'
import MaListe from './pages/MaListe.jsx'
import Profil from './pages/Profil.jsx'
import Bienvenue from './pages/Bienvenue.jsx'
import Playlists from './pages/Playlists.jsx'
import Playlist from './pages/Playlist.jsx'
import Importer from './pages/Importer.jsx'
import ProfilPublic from './pages/ProfilPublic.jsx'
import Confidentialite from './pages/Confidentialite.jsx'
import Lecteur from './components/Lecteur.jsx'
import MessageGlobal from './components/MessageGlobal.jsx'
import Retour from './components/Retour.jsx'

// Le styleguide (catalogue des jetons et composants) n'existe qu'en
// développement : `import.meta.env.DEV` vaut false au build, Vite
// supprime alors ce code et la page n'est pas livrée en production.
const Styleguide = import.meta.env.DEV ? lazy(() => import('./pages/Styleguide.jsx')) : null

export default function App() {
  const { pathname } = useLocation()
  const contenu = useRef(null)
  const cheminAffiche = useRef(pathname)

  // Changement de page : on remonte en haut et on place le focus sur le
  // contenu. Sans cela, au clavier ou avec un lecteur d'écran, le focus
  // resterait sur le lien cliqué dans l'en-tête et rien n'annoncerait la
  // nouvelle page. Pas au premier chargement : le navigateur s'en charge.
  useEffect(() => {
    if (cheminAffiche.current === pathname) return
    cheminAffiche.current = pathname
    window.scrollTo(0, 0)
    contenu.current?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <>
      <Header />

      {/* id="contenu" : cible du lien d'évitement. tabIndex={-1} : on peut y
          placer le focus par le code, sans l'ajouter au parcours au clavier. */}
      <main id="contenu" ref={contenu} tabIndex={-1} className="page-container">
        {/* <Routes> = table de correspondance "adresse → page" */}
        <Routes>
          {/* Ouvert à tous : l'accueil, la connexion, et plus bas les pages à partager */}
          <Route path="/" element={<Recherche />} />
          <Route path="/connexion" element={<Connexion />} />
          {/* Étape "Choisis ton username", juste après l'inscription */}
          <Route path="/bienvenue" element={<Bienvenue />} />
          {/* Une playlist publique peut être vue par lien, même sans compte :
              la page vérifie elle-même qui a le droit de la voir. */}
          <Route path="/playlist/:id" element={<Playlist />} />
          {/* Profil d'un membre : ouvert aux visiteurs (lien partagé), la page
              n'affiche son contenu qu'à ceux qui ont le droit de le voir. */}
          <Route path="/u/:username" element={<ProfilPublic />} />
          {/* Fiches du catalogue : consultables et écoutables sans compte */}
          <Route path="/disque/:id" element={<FicheDisque />} />
          <Route path="/artiste/:id" element={<FicheArtiste />} />
          <Route path="/label/:id" element={<FicheLabel />} />
          <Route path="/confidentialite" element={<Confidentialite />} />
          {Styleguide && (
            <Route path="/styleguide" element={<Suspense fallback={null}><Styleguide /></Suspense>} />
          )}

          {/* Tout le reste est réservé aux membres : <RouteProtegee> renvoie
              les visiteurs vers /connexion. ":id" est une partie variable de
              l'adresse, lue avec useParams(). */}
          <Route element={<RouteProtegee />}>
            <Route path="/collection" element={<MaListe liste="collection" />} />
            <Route path="/wantlist" element={<MaListe liste="wantlist" />} />
            <Route path="/playlists" element={<Playlists />} />
            <Route path="/playlists/importer" element={<Importer />} />
            <Route path="/profil" element={<Profil />} />
          </Route>

          {/* Toute adresse inconnue renvoie vers l'accueil */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <PiedDePage />
      <MessageGlobal />
      {/* Bouton « Avis » : sur toutes les pages, pour les visiteurs comme pour les membres */}
      <Retour />
      <BarreOnglets />

      {/* Le lecteur est en dehors de <Routes> : il reste affiché (et la
          musique continue) quand on change de page. */}
      <Lecteur />
    </>
  )
}
