// =============================================================
// MenuPlaylist.jsx — Bouton « + Ajouter à une playlist » et son menu.
//
// Props :
//   morceaux : le ou les morceaux à ajouter (un morceau, ou tout un disque)
//   libelle  : texte du bouton (sinon, juste « + » avec un libellé accessible)
//   titre    : nom de ce qu'on ajoute, pour le lecteur d'écran (« Ajouter Teardrop à… »)
//
// Le menu liste mes playlists, et celles auxquelles je collabore (avec
// « @auteur »), ✓ si le morceau y est déjà ; il permet
// d'en créer une nouvelle directement. Il se ferme avec Échap ou en
// cliquant ailleurs. S'il n'y a pas assez de place en dessous (bas de
// l'écran, ou lecteur ouvert), il s'ouvre vers le haut.
//
// Visiteur non connecté : le bouton l'envoie vers la connexion (les
// playlists sont réservées aux membres), puis le ramène ici.
//
// flottant : pour le lecteur. Sa file défile et couperait le menu : on le
// place alors directement dans la page (« portail »), au-dessus du bouton.
// =============================================================
import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { createPortal } from 'react-dom'
import { usePlaylists } from '../context/PlaylistsContext'
import { useAuth } from '../context/AuthContext'
import useVersConnexion from '../hooks/useVersConnexion'
import Icone from './Icone'

const LARGEUR = 280 // largeur du menu (voir le CSS)

export default function MenuPlaylist({ morceaux, libelle, titre, flottant = false }) {
  const { t } = useTranslation()
  const { playlists, creer, ajouterMorceaux } = usePlaylists()
  const { estConnecte } = useAuth()
  const versConnexion = useVersConnexion()
  const [ouvert, setOuvert] = useState(false)
  const [nouvelle, setNouvelle] = useState(null) // null = formulaire fermé, sinon le nom saisi
  const [message, setMessage] = useState(null)
  const [versLeHaut, setVersLeHaut] = useState(false)
  const [position, setPosition] = useState(null) // menu flottant : sa place à l'écran
  const racine = useRef(null)
  const panneau = useRef(null)
  const idMenu = useId()

  // Fermeture avec Échap ou clic à l'extérieur du menu.
  useEffect(() => {
    if (!ouvert) return
    const clic = (e) => racine.current && !racine.current.contains(e.target) && !panneau.current?.contains(e.target) && fermer()
    const touche = (e) => {
      if (e.key !== 'Escape') return
      racine.current?.querySelector('button')?.focus()
      fermer()
    }
    // Menu flottant : il n'est pas à côté de son bouton dans la page, on y amène le clavier
    if (flottant) panneau.current?.querySelector('button')?.focus()
    document.addEventListener('pointerdown', clic)
    document.addEventListener('keydown', touche)
    return () => {
      document.removeEventListener('pointerdown', clic)
      document.removeEventListener('keydown', touche)
    }
  }, [ouvert, flottant])

  // À l'ouverture : place disponible sous le bouton, en retirant la hauteur
  // du lecteur s'il est affiché (il est fixé en bas de l'écran).
  function ouvrir() {
    const bouton = racine.current.getBoundingClientRect()
    if (flottant) {
      const largeur = Math.min(LARGEUR, window.innerWidth - 16)
      setPosition({
        left: Math.max(8, Math.min(bouton.right - largeur, window.innerWidth - largeur - 8)),
        bottom: window.innerHeight - bouton.top + 4,
        width: largeur,
        maxHeight: Math.max(160, bouton.top - 12),
      })
      return setOuvert(true)
    }
    const lecteur = document.querySelector('.lecteur')?.getBoundingClientRect()
    const basVisible = lecteur ? lecteur.top : window.innerHeight
    setVersLeHaut(basVisible - bouton.bottom < 300 && bouton.top > 300)
    setOuvert(true)
  }

  function fermer() {
    setOuvert(false)
    setNouvelle(null)
    setMessage(null)
  }

  // Message de confirmation, puis fermeture automatique.
  function confirmer(texte) {
    setMessage(texte)
    setTimeout(fermer, 1400)
  }

  async function ajouterA(playlist) {
    try {
      const { ajoutes } = await ajouterMorceaux(playlist.id, morceaux)
      confirmer(ajoutes === 0 ? t('playlists.menu.dejaDedans', { nom: playlist.nom }) : t('playlists.menu.ajoute', { count: ajoutes, nom: playlist.nom }))
    } catch (err) {
      setMessage(t(err.message))
    }
  }

  async function creerEtAjouter(e) {
    e.preventDefault()
    try {
      const playlist = await creer(nouvelle, morceaux)
      confirmer(t('playlists.menu.creee', { nom: playlist.nom }))
    } catch (err) {
      setMessage(t(err.message))
    }
  }

  const placer = (menu) => (flottant ? createPortal(menu, document.body) : menu)

  // ✓ si TOUS les morceaux sont déjà dans la playlist
  const contientTout = (p) => morceaux.every((m) => p.morceaux.some((x) => x.id === m.id))

  return (
    <div ref={racine} className="menu-playlist">
      <button
        type="button"
        className={libelle ? 'btn' : 'menu-playlist__plus'}
        aria-expanded={ouvert}
        aria-controls={idMenu}
        aria-label={libelle ? undefined : t('playlists.menu.ajouterTitre', { titre })}
        title={libelle ? undefined : t('playlists.menu.titre')}
        onClick={() => (!estConnecte ? versConnexion() : ouvert ? fermer() : ouvrir())}
      >
        {/* Avec un libellé : « + Ajouter à une playlist » ; sans : le + seul */}
        <Icone nom="ajouter" taille={libelle ? 18 : 20} />
        {libelle}
      </button>

      {ouvert && placer(
        <div
          ref={panneau}
          id={idMenu}
          className={`menu-playlist__panneau ${flottant ? 'menu-playlist__panneau--flottant' : versLeHaut ? 'menu-playlist__panneau--haut' : ''}`}
          style={flottant ? position : undefined}
        >
          <p className="menu-playlist__titre">{t('playlists.menu.titre')}</p>

          {message ? (
            <p className="menu-playlist__message" role="status">
              {message}
            </p>
          ) : (
            <>
              <ul className="menu-playlist__liste">
                {playlists.map((p) => (
                  <li key={p.id}>
                    <button type="button" className="menu-playlist__choix" onClick={() => ajouterA(p)}>
                      <span>
                        {p.nom}
                        {p.collaborative && p.auteur?.username && <span className="menu-playlist__auteur"> · @{p.auteur.username}</span>}
                      </span>
                      <span className="menu-playlist__info">{contientTout(p) ? <Icone nom="valider" taille={16} /> : p.morceaux.length}</span>
                    </button>
                  </li>
                ))}
              </ul>

              {nouvelle === null ? (
                <button type="button" className="menu-playlist__choix menu-playlist__choix--nouvelle" onClick={() => setNouvelle('')}>
                  <Icone nom="ajouter" taille={16} /> {t('playlists.nouvelle')}
                </button>
              ) : (
                <form className="menu-playlist__form" onSubmit={creerEtAjouter}>
                  <input
                    // eslint-disable-next-line jsx-a11y/no-autofocus
                    autoFocus
                    type="text"
                    maxLength={60}
                    placeholder={t('playlists.nomPlaceholder')}
                    aria-label={t('playlists.nom')}
                    value={nouvelle}
                    onChange={(e) => setNouvelle(e.target.value)}
                  />
                  <button type="submit" className="btn btn--petit btn--plein" disabled={!nouvelle.trim()}>
                    {t('playlists.creer')}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
