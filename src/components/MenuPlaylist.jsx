// =============================================================
// MenuPlaylist.jsx — Bouton « + Ajouter à une playlist » et sa fenêtre.
//
// Props :
//   morceaux : le ou les morceaux à ajouter (un morceau, ou tout un disque)
//   libelle  : texte du bouton (sinon, juste « + » avec un libellé accessible)
//   titre    : nom de ce qu'on ajoute, pour le lecteur d'écran (« Ajouter Teardrop à… »)
//
// Le bouton ouvre une FENÊTRE (Fenetre.jsx), bien centrée sur mobile comme
// sur ordinateur, où qu'on soit (tableau, fiche disque, lecteur) :
//   - mes playlists et celles auxquelles je collabore (« @auteur »), chacune
//     avec sa petite couverture ; un nom trop long est coupé (« … ») ; ✓ si
//     le morceau y est déjà ;
//   - au-delà de 12 playlists, un champ pour en chercher une ;
//   - en bas, « Nouvelle playlist » : la fenêtre de création (la même que
//     partout), qui y met directement le ou les morceaux.
// Un clic sur une playlist ajoute, ferme la fenêtre et le confirme par un
// message bref en haut de l'écran.
//
// Visiteur non connecté : le bouton l'envoie vers la connexion (les
// playlists sont réservées aux membres), puis le ramène ici.
// =============================================================
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlaylists } from '../context/PlaylistsContext'
import { useAuth } from '../context/AuthContext'
import useVersConnexion from '../hooks/useVersConnexion'
import { signalerErreur, signalerSucces } from '../utils/signaler'
import { normaliser } from '../utils/texte'
import CouverturePlaylist from './CouverturePlaylist'
import Fenetre from './Fenetre'
import FenetreNouvellePlaylist from './FenetreNouvellePlaylist'
import Icone from './Icone'

const SEUIL_RECHERCHE = 12 // au-delà, un champ de recherche apparaît

export default function MenuPlaylist({ morceaux, libelle, titre }) {
  const { t } = useTranslation()
  const { playlists, ajouterMorceaux } = usePlaylists()
  const { estConnecte } = useAuth()
  const versConnexion = useVersConnexion()
  const [etape, setEtape] = useState(null) // null | 'choix' | 'creation'
  // Les fenêtres ne sont construites qu'au premier clic, puis gardées (pour
  // que leur fermeture rende le focus au bouton). Sans ça, chaque ligne d'une
  // liste de morceaux préparait d'avance deux fenêtres et toutes les
  // couvertures de playlists : des centaines d'éléments inutiles, et un
  // lecteur qui saccade en dépliant sa file.
  const [utilise, setUtilise] = useState(false)
  const [recherche, setRecherche] = useState('')
  const [envoi, setEnvoi] = useState(null) // id de la playlist en cours d'ajout

  function fermer() {
    setEtape(null)
    setRecherche('')
  }

  async function ajouterA(playlist) {
    setEnvoi(playlist.id)
    try {
      const { ajoutes } = await ajouterMorceaux(playlist.id, morceaux)
      fermer()
      if (ajoutes === 0) signalerSucces('playlists.menu.dejaDedans', { nom: playlist.nom })
      else signalerSucces('playlists.menu.ajoute', { count: ajoutes, nom: playlist.nom })
    } catch (err) {
      signalerErreur(err.message)
    } finally {
      setEnvoi(null)
    }
  }

  // ✓ si TOUS les morceaux sont déjà dans la playlist
  const contientTout = (p) => morceaux.every((m) => p.morceaux.some((x) => x.id === m.id))
  const avecRecherche = playlists.length > SEUIL_RECHERCHE
  const q = normaliser(recherche.trim())
  const visibles = q ? playlists.filter((p) => normaliser(p.nom).includes(q)) : playlists
  // Ce qu'on ajoute, rappelé sous le titre de la fenêtre
  const quoi = morceaux.length === 1 ? `« ${morceaux[0].titre} »` : t('playlists.nbMorceaux', { count: morceaux.length })

  return (
    <div className="menu-playlist">
      <button
        type="button"
        className={libelle ? 'btn' : 'menu-playlist__plus'}
        aria-haspopup="dialog"
        aria-label={libelle ? undefined : t('playlists.menu.ajouterTitre', { titre })}
        title={libelle ? undefined : t('playlists.menu.titre')}
        onClick={() => {
          if (!estConnecte) return versConnexion()
          setUtilise(true)
          setEtape('choix')
        }}
      >
        {/* Avec un libellé : « + Ajouter à une playlist » ; sans : le + seul */}
        <Icone nom="ajouter" taille={libelle ? 18 : 20} />
        {libelle}
      </button>

      {utilise && (
        <>
          <Fenetre
            ouverte={etape === 'choix'}
            onFermer={fermer}
            titre={t('playlists.menu.titre')}
            classe="fenetre--ajout"
            pied={
              <button type="button" className="ajout-playlist__nouvelle" onClick={() => setEtape('creation')}>
                <Icone nom="ajouter" taille={20} />
                <span>{t('playlists.nouvelle')}</span>
              </button>
            }
          >
            <p className="ajout-playlist__quoi">{quoi}</p>
            {avecRecherche && (
              <label className="champ-filtre fenetre__recherche">
                <Icone nom="recherche" taille={18} />
                <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder={t('playlists.menu.rechercher')} aria-label={t('playlists.menu.rechercher')} />
              </label>
            )}
            {playlists.length === 0 ? (
              <p className="note-bas">{t('playlists.menu.aucune')}</p>
            ) : visibles.length === 0 ? (
              <p className="note-bas">{t('playlists.menu.aucunResultat', { q: recherche.trim() })}</p>
            ) : (
              <ul className="ajout-playlist__liste">
                {visibles.map((p) => {
                  const deja = contientTout(p)
                  return (
                    <li key={p.id}>
                      <button type="button" className="ajout-playlist__choix" disabled={envoi !== null} onClick={() => ajouterA(p)}>
                        <CouverturePlaylist playlist={p} taille="petite" />
                        <span className="ajout-playlist__textes">
                          <span className="ajout-playlist__nom">{p.nom}</span>
                          <span className="ajout-playlist__meta">
                            {p.collaborative && p.auteur?.username && `@${p.auteur.username} · `}
                            {t('playlists.nbMorceaux', { count: p.morceaux.length })}
                          </span>
                        </span>
                        {deja && (
                          <span className="ajout-playlist__deja" title={t('playlists.menu.dejaDedans', { nom: p.nom })}>
                            <Icone nom="valider" taille={18} />
                            <span className="visuellement-cache">{t('playlists.menu.dejaCourt')}</span>
                          </span>
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </Fenetre>

          {/* « Nouvelle playlist » : la fenêtre de création, avec ces morceaux dedans */}
          <FenetreNouvellePlaylist
            ouverte={etape === 'creation'}
            onFermer={fermer}
            morceaux={morceaux}
            apresCreation={(p, invitations) =>
              invitations > 0 ? signalerSucces('playlists.menu.creeeInvitations', { nom: p.nom, count: invitations }) : signalerSucces('playlists.menu.creee', { nom: p.nom })
            }
          />
        </>
      )}
    </div>
  )
}
