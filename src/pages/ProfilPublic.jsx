// =============================================================
// ProfilPublic.jsx — Le profil d'un membre (/u/:username).
//
// - Profil public, ou dont je suis un abonné accepté : ses playlists
//   publiques, sa collection et sa wantlist, en onglets.
// - Profil privé : « Ce profil est privé 🔒 » et « Demander à s'abonner ».
// - Mon propre profil : ce que voient les autres.
// Ouvert aux visiteurs (lien partagé) ; s'abonner demande un compte.
// =============================================================
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useLecteur } from '../context/LecteurContext'
import { getProfilPublic } from '../services/social'
import { getDisques } from '../services/catalogue'
import useChargement from '../hooks/useChargement'
import useApparition from '../animations/useApparition'
import { partagerLien } from '../utils/partage'
import Avatar from '../components/Avatar'
import BoutonAbonnement from '../components/BoutonAbonnement'
import Reseau from '../components/Reseau'
import GrilleDisques from '../components/GrilleDisques'
import CouverturePlaylist from '../components/CouverturePlaylist'
import Chargement from '../components/Chargement'

const ONGLETS = ['playlists', 'collection', 'wantlist']

function Playlists({ playlists }) {
  const { t } = useTranslation()
  const lecteur = useLecteur()
  if (playlists.length === 0) return <p className="etat-vide">{t('social.vides.playlists')}</p>
  return (
    <ul className="grille-playlists">
      {playlists.map((p) => (
        <li key={p.id} className="carte-playlist">
          <div className="carte-playlist__visuel">
            <CouverturePlaylist playlist={p} />
            {p.morceaux.length > 0 && (
              <button type="button" className="carte-playlist__jouer" onClick={() => lecteur.lire(p.morceaux)} aria-label={t('lecteur.ecouterTitre', { titre: p.nom })}>
                ▶
              </button>
            )}
          </div>
          <Link to={`/playlist/${p.id}`} className="carte-playlist__nom">
            {p.nom}
          </Link>
          <p className="carte__meta">
            {t('playlists.nbMorceaux', { count: p.morceaux.length })}
            {p.abonnes > 0 && ` · ${t('playlist.abonnes', { count: p.abonnes })}`}
          </p>
        </li>
      ))}
    </ul>
  )
}

function Disques({ entrees, vide }) {
  const ids = entrees.map((e) => e.id)
  const { donnees } = useChargement(() => getDisques(ids), [ids.join(',')])
  if (!donnees) return <Chargement />
  return <GrilleDisques disques={donnees} messageVide={vide} />
}

export default function ProfilPublic() {
  const { username } = useParams()
  const { t } = useTranslation()
  const { utilisateur } = useAuth()
  const [version, setVersion] = useState(0) // +1 = recharger après un abonnement
  const [onglet, setOnglet] = useState('playlists')
  const [message, setMessage] = useState(null)
  const { donnees: profil, chargement, erreur } = useChargement(() => getProfilPublic(username), [username, utilisateur?.id, version])
  const conteneur = useApparition([Boolean(profil), username])

  if (chargement && !profil) return <Chargement />
  if (erreur) return <p className="etat-vide">{t(erreur.message)}</p>
  if (!profil) return <p className="etat-vide">{t('social.erreurs.introuvable')}</p>

  async function partager() {
    const resultat = await partagerLien({ url: `${window.location.origin}/u/${profil.username}`, titre: t('profil.partage.titreLien', { username: profil.username }) })
    if (resultat === 'copie') setMessage(t('profil.partage.copie'))
    if (resultat === 'echec') setMessage(t('profil.partage.echec'))
  }

  return (
    <section ref={conteneur} className="page profil-public">
      <header data-anim className="profil__identite">
        <Avatar utilisateur={profil} taille="grande" />
        <div>
          <span className="entite__type">{t('social.utilisateur')}</span>
          <h1>@{profil.username}</h1>
          <Reseau profil={profil} />
          <div className="profil__actions">
            <BoutonAbonnement membre={profil} onChange={() => setVersion((v) => v + 1)} />
            <button type="button" className="btn" onClick={partager}>
              {t('profil.partage.bouton')}
            </button>
            {profil.relation === 'moi' && (
              <Link to="/profil" className="btn btn--lien">
                {t('social.modifierProfil')}
              </Link>
            )}
          </div>
          {profil.relation === 'moi' && <p className="note-bas">{t('social.moi')}</p>}
          {message && (
            <p className="note-bas" role="status">
              {message}
            </p>
          )}
        </div>
      </header>

      {!profil.contenuVisible ? (
        <div data-anim className="profil-public__prive">
          <h2>{t('social.profilPrive')}</h2>
          <p>{profil.relation === 'en_attente' ? t('social.profilPriveAttente') : t('social.profilPriveTexte')}</p>
        </div>
      ) : (
        <>
          <div data-anim className="onglets" role="tablist">
            {ONGLETS.map((o) => (
              <button key={o} type="button" role="tab" aria-selected={onglet === o} className="onglets__onglet" onClick={() => setOnglet(o)}>
                {t(`social.onglets.${o}`)}{' '}
                <span className="badge">{o === 'playlists' ? profil.playlists.length : profil.listes[o].length}</span>
              </button>
            ))}
          </div>
          <div role="tabpanel">
            {onglet === 'playlists' ? <Playlists playlists={profil.playlists} /> : <Disques key={onglet} entrees={profil.listes[onglet]} vide={t(`social.vides.${onglet}`)} />}
          </div>
        </>
      )}
    </section>
  )
}
