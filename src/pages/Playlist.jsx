// =============================================================
// Playlist.jsx — Une playlist (/playlist/:id).
//
// Trois cas :
//   - c'est MA playlist : je peux la renommer, la rendre publique ou
//     privée, la partager, la supprimer (actions rangées dans le menu ⋯), et gérer ses morceaux
//     (retirer, réordonner par glisser-déposer : souris, doigt ou clavier) ;
//     j'invite aussi des collaborateurs (mes abonnés ou des profils publics) ;
//   - j'y COLLABORE (l'auteur m'a invité et j'ai accepté) : je gère ses
//     morceaux comme l'auteur, mais pas son nom, sa visibilité ni l'option smart ;
//   - on m'INVITE à y collaborer : je la vois (même privée), en lecture
//     seule, avec un bandeau « Accepter / Refuser » ;
//   - c'est la playlist d'un autre : visible seulement si elle ET le
//     profil de son auteur sont publics, en lecture seule (même sans
//     compte, via un lien partagé).
// Les morceaux forment un TABLEAU (maquette E4) : vignette (▶ au survol),
// titre et artiste, vinyle, BPM, tonalité (pastille Camelot), qualité de
// l'enchaînement vers le suivant (smart), « + », « partager » et menu ⋯
// de la ligne. Lien partagé d'un morceau (?morceau=…) : sa ligne est mise
// en avant ; la page reste en haut, sur la couverture.
// Dans les deux cas : « Tout écouter » ou écouter un morceau, une
// recherche dans les morceaux, et des FILTRES (genre, style, année…)
// comme dans Collection / Wantlist, dans une feuille : ils
// donnent une playlist « sur mesure » qu'on écoute directement
// (« Écouter la sélection »). Les filtres sont dans l'URL : le lien partagé
// garde la sélection.
// ANALYSER LA PLAYLIST (auteur et collaborateurs) : vinyles (Discogs), BPM et
// tonalités (GetSongBPM) des morceaux incomplets, à accepter ou non.
// SMART PLAYLIST (option de l'auteur) : les morceaux s'affichent, et se
// jouent, dans un ordre calculé pour bien s'enchaîner (utils/enchainement.js).
// L'ordre enregistré n'est pas touché : désactivée, la playlist reprend son
// ordre d'origine (celui de l'import, ou celui choisi à la main).
// =============================================================
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import { useConfirmation } from '../context/ConfirmationContext'
import { usePlaylists } from '../context/PlaylistsContext'
import { useLecteur } from '../context/LecteurContext'
import { getPlaylist } from '../services/playlists'
import { getDisques } from '../services/catalogue'
import useChargement from '../hooks/useChargement'
import useFiltresUrl from '../hooks/useFiltresUrl'
import useGlisserDeposer from '../hooks/useGlisserDeposer'
import { correspond, extraireOptions, filtresActifs, trier } from '../utils/filtres'
import { normaliser } from '../utils/texte'
import { versFiltrable } from '../utils/filtrerMorceaux'
import { ordreSmart, qualiteEnchainement } from '../utils/enchainement'
import FormulaireBpm from '../components/FormulaireBpm'
import PastilleCle from '../components/PastilleCle'
import PastilleEnchainement from '../components/PastilleEnchainement'
import Vignette from '../components/Vignette'
import MenuPlaylist from '../components/MenuPlaylist'
import BoutonPartager from '../components/BoutonPartager'
import { nePlusSuivrePlaylist, suivrePlaylist } from '../services/social'
import useApparition from '../animations/useApparition'
import { partagerLien } from '../utils/partage'
import { signalerErreur, signalerSucces } from '../utils/signaler'
import { useNotifications } from '../context/NotificationsContext'
import CouverturePlaylist from '../components/CouverturePlaylist'
import BoutonEcoute from '../components/BoutonEcoute'
import Collaborateurs from '../components/Collaborateurs'
import AnalysePlaylist from '../components/AnalysePlaylist'
import Egaliseur from '../components/Egaliseur'
import PanneauFiltres from '../components/PanneauFiltres'
import Chargement from '../components/Chargement'
import MenuActions from '../components/MenuActions'
import Icone from '../components/Icone'
import EtatErreur from '../components/EtatErreur'

const DESCRIPTION_MAX = 200
// Tris proposés : l'ordre choisi par l'auteur d'abord.
const TRIS_PLAYLIST = ['ordre', 'titre', 'artiste', 'bpmAsc', 'bpmDesc', 'anneeDesc', 'anneeAsc']
// Une longue playlist s'affiche par tranches (un import peut avoir 2 000 morceaux).
const TRANCHE = 200
const COMPARATEURS = {
  titre: (a, b) => a.titre.localeCompare(b.titre),
  artiste: (a, b) => a.artiste.localeCompare(b.artiste),
  // Sans BPM : à la fin, dans les deux sens
  bpmAsc: (a, b) => (a.bpm ?? 9999) - (b.bpm ?? 9999),
  bpmDesc: (a, b) => (b.bpm ?? 0) - (a.bpm ?? 0),
  anneeDesc: (a, b) => (b.annee ?? 0) - (a.annee ?? 0),
  anneeAsc: (a, b) => (a.annee ?? 9999) - (b.annee ?? 9999),
}

export default function Playlist() {
  const { id } = useParams()
  const { t, i18n } = useTranslation()
  const confirmer = useConfirmation()
  const navigate = useNavigate()
  const location = useLocation()
  const { utilisateur } = useAuth()
  const mesPlaylists = usePlaylists()
  const lecteur = useLecteur()
  const notifications = useNotifications()

  // Ma playlist, ou une playlist à laquelle je collabore ? Elle est déjà dans
  // le contexte (et se met à jour toute seule).
  const mienne = mesPlaylists.trouver(id)
  // Sinon, on demande au service si on a le droit de la voir.
  const { donnees: autre, chargement, erreur, recharger } = useChargement(
    () => (mienne ? Promise.resolve(null) : getPlaylist(id, utilisateur?.id)),
    [id, Boolean(mienne), utilisateur?.id],
  )
  const playlist = mienne ?? autre
  const peutEditer = Boolean(mienne) // les morceaux : l'auteur et ses collaborateurs
  const estProprietaire = peutEditer && !mienne.collaborative // le reste : l'auteur seulement
  const collaborative = (playlist?.collaborateurs?.length ?? 0) > 0

  // Suivie ou non : la réponse du serveur, ou mon dernier clic sur cette playlist
  const [suiviLocal, setSuiviLocal] = useState(null) // { id, suivie }
  const [renommage, setRenommage] = useState(null) // null = pas en cours, sinon le nom saisi
  const [description, setDescription] = useState(null) // null = pas en cours, sinon le texte saisi
  const [message, setMessage] = useState(null) // { type, texte }
  const [annonce, setAnnonce] = useState('') // lu par les lecteurs d'écran après un déplacement
  const refCollaborateurs = useRef(null) // pour ouvrir l'invitation depuis le menu ⋯
  const [edition, setEdition] = useState(null) // id du morceau dont on corrige le BPM, sinon null
  const aFocaliser = useRef(null) // poignée à garder sous le clavier après un déplacement
  // Ordre provisoire affiché juste après un déplacement, le temps que la
  // sauvegarde revienne (évite que la ligne « saute » à son ancienne place).
  const [provisoire, setProvisoire] = useState(null) // { pour: liste d'origine, morceaux: nouvel ordre }
  const conteneur = useApparition([Boolean(playlist)])

  // ---------- Filtres ----------
  const { filtres, modifier, reinitialiser } = useFiltresUrl()
  const tous = useMemo(() => playlist?.morceaux ?? [], [playlist?.morceaux])
  const smart = Boolean(playlist?.smart)
  // L'ordre « de base » : celui enregistré, ou l'ordre smart calculé à partir de lui.
  const ordreDeBase = useMemo(() => (smart ? ordreSmart(tous) : tous), [smart, tous])
  // Les filtres portent sur les disques : on charge la fiche du disque de chaque morceau.
  const idsDisques = [...new Set(tous.map((m) => m.disqueId).filter(Boolean))]
  const { donnees: disques } = useChargement(() => getDisques(idsDisques), [idsDisques.join(',')])
  const disqueDe = new Map((disques ?? []).map((d) => [d.id, d]))

  const morceaux = provisoire?.pour === tous ? provisoire.morceaux : ordreDeBase
  // Recherche dans les morceaux (« Filtrer les morceaux ») : titre, artiste, disque
  const recherche = normaliser(filtres.q.trim())
  const filtre = filtresActifs(filtres) || Boolean(recherche)
  const tri = filtres.tri || 'ordre'
  // Ce que les filtres savent de chaque morceau (son disque, ou les données importées)
  const filtrables = morceaux.map((m) => versFiltrable(m, disqueDe.get(m.disqueId)))
  const trouve = (m) => !recherche || normaliser(`${m.titre} ${m.artiste} ${m.disqueTitre ?? ''}`).includes(recherche)
  const correspondants = morceaux.filter((m, i) => trouve(m) && correspond(filtrables[i], filtres))
  const affiches = trier(correspondants, tri, COMPARATEURS)
  // Un élément par morceau : les nombres du panneau comptent des morceaux.
  const options = extraireOptions(filtrables, filtres)
  const avecBpm = morceaux.some((m) => m.bpm)
  const avecDonnees = morceaux.some((m) => m.bpm || m.tonalite) // de quoi calculer un ordre smart
  // Les pastilles d'enchaînement n'ont de sens que sur la playlist complète, dans l'ordre smart.
  const montrerEnchainements = smart && !filtre && tri === 'ordre'
  // « Ordre smart : 3 enchaînements parfaits sur 4 » (à droite de la barre)
  const resumeSmart = useMemo(() => {
    if (!montrerEnchainements) return { parfaits: 0, total: 0 }
    const qualites = morceaux.slice(1).map((m, i) => qualiteEnchainement(morceaux[i], m)).filter(Boolean)
    return { parfaits: qualites.filter((q) => q === 'parfait').length, total: qualites.length }
  }, [montrerEnchainements, morceaux])
  const [tranches, setTranches] = useState(1)
  // Morceau partagé (?morceau=id) : s'il est loin dans une longue playlist,
  // on affiche d'emblée assez de tranches pour qu'il soit dans la page.
  const signale = new URLSearchParams(location.search).get('morceau')
  const rangSignale = signale ? affiches.findIndex((m) => m.id === signale) : -1
  const visibles = affiches.slice(0, Math.max(tranches, Math.ceil((rangSignale + 1) / TRANCHE)) * TRANCHE)

  // On ne réordonne que la playlist complète, dans son ordre : avec un filtre
  // ou un tri, la place d'un morceau à l'écran n'est pas sa place réelle.
  // Idem en smart : l'ordre affiché est calculé, ce n'est pas l'ordre enregistré.
  // (Pendant la correction d'un BPM, une ligne de formulaire s'insère : on ne glisse pas.)
  const reordonnable = peutEditer && !filtre && tri === 'ordre' && !smart && !edition

  const deplacer = (de, vers) => {
    const nouvelOrdre = [...morceaux]
    const [deplace] = nouvelOrdre.splice(de, 1)
    nouvelOrdre.splice(vers, 0, deplace)
    setProvisoire({ pour: tous, morceaux: nouvelOrdre })
    setAnnonce(t('playlist.deplace', { titre: deplace.titre, position: vers + 1, total: nouvelOrdre.length }))
    mesPlaylists.deplacerMorceau(playlist.id, de, vers).catch((err) => {
      setProvisoire(null) // l'ordre d'avant revient à l'écran
      setAnnonce('')
      signalerErreur(err.message)
    })
  }
  const { liste: refListe, demarrer, styleLigne, clavier, glisse } = useGlisserDeposer({ actif: reordonnable, deplacer })

  // Après un déplacement au clavier, la poignée garde le focus (la ligne a changé de place dans la page).
  useEffect(() => {
    if (!aFocaliser.current) return
    document.querySelector(`[data-poignee="${CSS.escape(aFocaliser.current)}"]`)?.focus()
    aFocaliser.current = null
  }, [morceaux])

  if (mesPlaylists.chargement || (!playlist && chargement)) return <Chargement />
  if (!playlist && erreur) return <EtatErreur erreur={erreur} recharger={recharger} />
  if (!playlist) {
    // Visiteur : c'est peut-être sa playlist privée → on lui propose de se connecter.
    if (!utilisateur) return <Navigate to={`/connexion?retour=${encodeURIComponent(location.pathname)}`} replace />
    return <p className="etat-vide">{t('playlist.introuvable')}</p>
  }

  const auteur = estProprietaire ? utilisateur : playlist.auteur
  const signaler = (type, cle, options) => setMessage({ type, texte: t(cle, options) })

  // ---------- Suivre la playlist d'un autre ----------
  const suivie = suiviLocal?.id === playlist.id ? suiviLocal.suivie : Boolean(playlist.suivie)
  async function basculerSuivi() {
    try {
      const { suivie: nouvel } = await (suivie ? nePlusSuivrePlaylist(playlist.id) : suivrePlaylist(playlist.id))
      setSuiviLocal({ id: playlist.id, suivie: nouvel })
      signaler('succes', nouvel ? 'social.suivieMessage' : 'social.plusSuivieMessage')
    } catch (err) {
      signaler('erreur', err.message)
    }
  }

  // ---------- Invitation à collaborer (je suis l'invité) ----------
  // Accepter : la playlist rejoint « Mes playlists », je peux gérer ses
  // morceaux. Refuser : l'invitation disparaît (la page se recharge : une
  // playlist privée n'est alors plus visible).
  async function repondreInvitation(accepter) {
    try {
      if (accepter) {
        await mesPlaylists.accepterInvitation(playlist.id)
        signalerSucces('social.invitations.acceptee', { nom: playlist.nom })
      } else {
        await mesPlaylists.refuserInvitation(playlist.id)
        signalerSucces('social.invitations.refusee')
        recharger()
      }
    } catch (err) {
      signalerErreur(err.message)
    }
    notifications.recharger()
  }

  // ---------- Actions du propriétaire ----------
  async function renommer(e) {
    e.preventDefault()
    try {
      await mesPlaylists.renommer(playlist.id, renommage)
      setRenommage(null)
      signaler('succes', 'playlist.renommee')
    } catch (err) {
      signaler('erreur', err.message)
    }
  }
  async function enregistrerDescription(e) {
    e.preventDefault()
    try {
      await mesPlaylists.definirDescription(playlist.id, description.trim())
      setDescription(null)
      signaler('succes', 'playlist.description.enregistree')
    } catch (err) {
      signaler('erreur', err.message)
    }
  }
  async function basculerVisibilite() {
    const estPublique = !playlist.estPublique
    try {
      await mesPlaylists.definirVisibilite(playlist.id, estPublique)
    } catch (err) {
      return signaler('erreur', err.message)
    }
    signaler('succes', estPublique ? 'playlist.devenuePublique' : 'playlist.devenuePrivee')
  }
  async function basculerSmart() {
    const actif = !smart
    try {
      await mesPlaylists.definirSmart(playlist.id, actif)
    } catch (err) {
      return signaler('erreur', err.message)
    }
    signaler('succes', actif ? 'playlist.smart.activee' : 'playlist.smart.desactivee')
  }
  async function supprimer() {
    if (!(await confirmer({ titre: t('playlist.confirmerSuppression', { nom: playlist.nom }), action: t('commun.supprimer'), danger: true }))) return
    try {
      await mesPlaylists.supprimer(playlist.id)
    } catch (err) {
      return signaler('erreur', err.message)
    }
    navigate('/playlists')
  }
  async function partager() {
    const url = `${window.location.origin}/playlist/${playlist.id}`
    const resultat = await partagerLien({ url, titre: playlist.nom })
    if (resultat === 'copie') signaler('succes', 'profil.partage.copie')
    if (resultat === 'echec') signaler('erreur', 'profil.partage.echec')
  }

  // Actions du menu ⋯ (dans l'ordre affiché). La lecture aléatoire est un
  // interrupteur : le même que celui du lecteur, coché quand il est actif.
  const actionsSecondaires = [
    { cle: 'aleatoire', libelle: t('playlist.ecouteAleatoire'), icone: 'aleatoire', coche: lecteur.aleatoire, onChoisir: lecteur.basculerAleatoire },
    ...(estProprietaire
      ? [
          { cle: 'renommer', libelle: t('playlist.renommer'), icone: 'modifier', onChoisir: () => setRenommage(playlist.nom) },
          {
            cle: 'description',
            libelle: t(playlist.description ? 'playlist.description.modifier' : 'playlist.description.ajouter'),
            icone: 'fichier',
            onChoisir: () => setDescription(playlist.description ?? ''),
          },
          // Inviter : un username est nécessaire pour avoir des abonnés
          ...(utilisateur?.username
            ? [{ cle: 'inviter', libelle: t('playlist.collaborateurs.inviterMenu'), icone: 'abonnes', onChoisir: () => refCollaborateurs.current?.inviter() }]
            : []),
          { cle: 'supprimer', libelle: t('playlist.supprimer'), icone: 'supprimer', danger: true, separe: true, onChoisir: supprimer },
        ]
      : []),
  ]

  return (
    <section ref={conteneur} className="page">
      {/* En-tête : couverture, nom, auteur, actions */}
      <header data-anim className="playlist__entete">
        {/* Comme sur la fiche d'un disque : le bouton ▶ apparaît au survol de la
            couverture (toujours visible au doigt). Il joue la même chose que
            « Tout écouter » : la sélection affichée si des filtres sont actifs. */}
        <div className="playlist__couverture">
          <CouverturePlaylist playlist={playlist} taille="grande" />
          <span className="playlist__couverture-ecoute">
            <BoutonEcoute morceaux={affiches} titre={playlist.nom} playlistId={playlist.id} />
          </span>
        </div>
        <div className="playlist__identite">
          <p className="playlist__type">
            {t('playlist.type')} · {playlist.estPublique ? t('playlists.publique') : (
              <>
                <Icone nom="prive" taille={14} className="icone-texte" /> {t('playlists.privee')}
              </>
            )}
            {collaborative && ` · ${t('playlist.collaborateurs.type')}`}
          </p>

          {renommage === null ? (
            <h1>{playlist.nom}</h1>
          ) : (
            <form className="playlist__renommer" onSubmit={renommer}>
              <input
                // eslint-disable-next-line jsx-a11y/no-autofocus
                autoFocus
                type="text"
                maxLength={60}
                aria-label={t('playlists.nom')}
                value={renommage}
                onChange={(e) => setRenommage(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && setRenommage(null)}
              />
              <button type="submit" className="btn btn--petit btn--plein" disabled={!renommage.trim()}>
                {t('commun.enregistrer')}
              </button>
              <button type="button" className="btn btn--petit btn--lien" onClick={() => setRenommage(null)}>
                {t('commun.annuler')}
              </button>
            </form>
          )}

          {/* Description : écrite par l'auteur, 200 caractères au plus */}
          {description === null ? (
            playlist.description && <p className="playlist__description">{playlist.description}</p>
          ) : (
            <form className="playlist__description-form" onSubmit={enregistrerDescription}>
              <textarea
                // eslint-disable-next-line jsx-a11y/no-autofocus
                autoFocus
                rows={3}
                aria-label={t('playlist.description.libelle')}
                aria-describedby="description-compteur"
                placeholder={t('playlist.description.placeholder')}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && setDescription(null)}
              />
              {/* Un emoji compte pour un caractère : [...texte] découpe par caractère */}
              <span id="description-compteur" className={`note-bas ${[...description.trim()].length > DESCRIPTION_MAX ? 'playlist__compteur--trop' : ''}`}>
                {t('playlist.description.compteur', { n: [...description.trim()].length, max: DESCRIPTION_MAX })}
              </span>
              <div className="playlist__description-boutons">
                <button type="submit" className="btn btn--petit btn--plein" disabled={[...description.trim()].length > DESCRIPTION_MAX}>
                  {t('commun.enregistrer')}
                </button>
                <button type="button" className="btn btn--petit btn--lien" onClick={() => setDescription(null)}>
                  {t('commun.annuler')}
                </button>
              </div>
            </form>
          )}

          <p className="page__intro">
            {auteur?.username && (
              <>
                <Link to={`/u/${auteur.username}`}>@{auteur.username}</Link> ·{' '}
              </>
            )}
            {t('playlists.nbMorceaux', { count: playlist.morceaux.length })}
            {playlist.origine === 'youtube' && <> · {t('playlist.sourceYouTube')}</>}
            {/* Compteur d'abonnés : les membres qui suivent cette playlist */}
            {playlist.abonnes > 0 && <> · {t('playlist.abonnes', { count: playlist.abonnes })}</>}
          </p>

          {/* On m'invite à collaborer : je réponds ici, ou depuis mon profil */}
          {playlist.invitation && !peutEditer && (
            <div className="bandeau-invitation">
              <p className="bandeau-invitation__texte">
                <span className="pastille-alerte" aria-hidden="true" />
                {t('social.invitations.banniere', { username: playlist.auteur?.username })}
              </p>
              <div className="bandeau-invitation__boutons">
                <button type="button" className="btn btn--petit btn--plein" onClick={() => repondreInvitation(true)}>
                  {t('social.demandes.accepter')}
                </button>
                <button type="button" className="btn btn--petit" onClick={() => repondreInvitation(false)}>
                  {t('social.demandes.refuser')}
                </button>
              </div>
            </div>
          )}

          {/* Actions : les deux principales en clair (tout écouter, partager),
              les autres dans le menu ⋯ juste à droite. */}
          <div className="playlist__actions">
            {/* Avec des filtres, on écoute la sélection (dans l'ordre affiché) */}
            <button type="button" className="btn btn--plein" disabled={affiches.length === 0} onClick={() => lecteur.lire(affiches, undefined, { playlistId: playlist.id })}>
              <Icone nom="lecture" taille={18} />
              {filtre ? t('playlist.ecouterSelection', { count: affiches.length }) : t('playlist.toutEcouter')}
            </button>
            <button type="button" className="btn" onClick={partager}>
              <Icone nom="partager" taille={18} />
              {t('profil.partage.bouton')}
            </button>
            {/* Playlist d'un autre membre : la suivre, ou copier ses morceaux chez moi */}
            {!peutEditer && utilisateur && (
              <>
                <button type="button" className="btn" aria-pressed={suivie} onClick={basculerSuivi}>
                  {suivie && <Icone nom="valider" taille={18} />}
                  {suivie ? t('social.suivie') : t('social.suivre')}
                </button>
                {playlist.morceaux.length > 0 && <MenuPlaylist morceaux={playlist.morceaux} libelle={t('social.copierDans')} />}
              </>
            )}
            <MenuActions libelle={t('playlist.plusActions')} actions={actionsSecondaires} />
          </div>

          {estProprietaire && (
            <button type="button" role="switch" aria-checked={playlist.estPublique} className="interrupteur playlist__visibilite" onClick={basculerVisibilite}>
              <span className="interrupteur__piste" aria-hidden="true">
                <span className="interrupteur__bouton" />
              </span>
              {t('playlist.publiqueLibelle')}
            </button>
          )}
          {estProprietaire && playlist.estPublique && !utilisateur.estPublic && <p className="note-bas">{t('playlist.profilPrive')}</p>}

          {/* Smart playlist : proposée dès qu'un morceau a un BPM ou une tonalité */}
          {estProprietaire && (avecDonnees || smart) && (
            <div className="playlist__smart">
              <button type="button" role="switch" aria-checked={smart} aria-describedby="smart-explication" className="interrupteur" onClick={basculerSmart}>
                <span className="interrupteur__piste" aria-hidden="true">
                  <span className="interrupteur__bouton" />
                </span>
                {t('playlist.smart.libelle')}
              </button>
              <p id="smart-explication" className="note-bas">
                {t('playlist.smart.explication')}
              </p>
            </div>
          )}
          {!estProprietaire && smart && <p className="note-bas">{t('playlist.smart.noteAutre')}</p>}

          <Collaborateurs ref={refCollaborateurs} playlist={playlist} estProprietaire={estProprietaire} estCollaborateur={peutEditer && !estProprietaire} />

          {message && (
            <p className={`message message--${message.type}`} role={message.type === 'erreur' ? 'alert' : 'status'}>
              {message.texte}
            </p>
          )}
        </div>
      </header>

      {/* Retrouver vinyles, BPM et tonalités (auteur et collaborateurs) */}
      {peutEditer && <AnalysePlaylist playlist={playlist} />}

      {/* Morceaux */}
      {playlist.morceaux.length === 0 ? (
        <p className="etat-vide">{peutEditer ? t('playlist.vide') : t('playlist.videAutre')}</p>
      ) : (
        <PanneauFiltres
          mode="feuille"
          options={options}
          filtres={{ ...filtres, tri }}
          modifier={modifier}
          reinitialiser={reinitialiser}
          tris={TRIS_PLAYLIST.filter((x) => avecBpm || !x.startsWith('bpm'))}
          nombre={affiches.length}
          compte={filtre ? t('playlist.selection', { count: affiches.length, total: morceaux.length }) : t('playlists.nbMorceaux', { count: morceaux.length })}
          outils={
            <label className="champ-filtre">
              <Icone nom="recherche" taille={18} />
              <input type="search" value={filtres.q} onChange={(e) => modifier({ q: e.target.value })} placeholder={t('playlist.filtrerMorceaux')} aria-label={t('playlist.filtrerMorceaux')} />
            </label>
          }
          resume={montrerEnchainements && resumeSmart.total > 0 && <p className="filtrage__compte">{t('playlist.smart.resume', { count: resumeSmart.parfaits, total: resumeSmart.total })}</p>}
        >
          <div className="playlist__liste">
            {/* Smart : l'ordre est calculé ; on réordonne à la main après l'avoir désactivée */}
            {estProprietaire && smart && !filtre && tri === 'ordre' && (
              <p className="note-bas playlist__note">
                {t('playlist.smart.note')} {morceaux.some((m) => !(m.bpm || m.tonalite)) && t('playlist.smart.sansDonnees')}
              </p>
            )}

            {/* Réordonner n'a de sens que sur la playlist complète, dans son ordre */}
            {peutEditer && !smart && (filtre || tri !== 'ordre') && (
              <p className="note-bas playlist__note">
                {t('playlist.reordonnerImpossible')}{' '}
                <button type="button" className="btn btn--lien" onClick={() => reinitialiser({ tri: '', q: '' })}>
                  {t('playlist.revenirOrdre')}
                </button>
              </p>
            )}

            {affiches.length === 0 ? (
              <p className="etat-vide">{t('playlist.aucunResultat')}</p>
            ) : (
              <div className="tableau">
                <table className={`tableau__table tableau--playlist ${glisse ? 'tableau--tri' : ''}`}>
                  <thead>
                    <tr>
                      {reordonnable && (
                        <th scope="col" className="tableau__poignee">
                          <span className="visuellement-cache">{t('tableau.deplacer')}</span>
                        </th>
                      )}
                      <th scope="col" className="tableau__vignette-cellule">
                        <span className="visuellement-cache">{t('tableau.ecoute')}</span>
                      </th>
                      <th scope="col">{t('tableau.titre')}</th>
                      <th scope="col" className="tableau__ordi tableau__vinyle">{t('tableau.vinyle')}</th>
                      {avecDonnees && (
                        <>
                          <th scope="col" className="tableau__ordi tableau__bpm">{t('tableau.bpm')}</th>
                          <th scope="col" className="tableau__ordi tableau__cle">{t('tableau.cle')}</th>
                        </>
                      )}
                      {montrerEnchainements && <th scope="col" className="tableau__ordi tableau__suivant">{t('tableau.suivant')}</th>}
                      <th scope="col" className="tableau__actions">
                        <span className="visuellement-cache">{t('tableau.actions')}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody ref={refListe}>
                    {visibles.map((m, i) => {
                      const enCours = lecteur.estEnCours(m.id)
                      const joue = enCours && lecteur.etat === 'lecture'
                      const saisi = glisse?.de === i
                      const disque = disqueDe.get(m.disqueId)
                      // Qualité du passage vers le morceau SUIVANT (colonne « Vers le suivant »)
                      const qualite = montrerEnchainements && affiches[i + 1] ? qualiteEnchainement(m, affiches[i + 1]) : null
                      const bpm = m.bpm ? m.bpm.toLocaleString(i18n.language, { maximumFractionDigits: 1 }) : null
                      const vinyle = disque ? [disque.format, disque.year].filter(Boolean).join(' · ') : m.disqueId ? m.annee : null
                      const actionsLigne = peutEditer
                        ? [
                            { cle: 'bpm', libelle: t('playlist.bpm.corriger'), icone: 'modifier', onChoisir: () => setEdition(m.id) },
                            {
                              cle: 'retirer',
                              libelle: t('playlist.retirerMenu'),
                              icone: 'supprimer',
                              danger: true,
                              separe: true,
                              onChoisir: () => mesPlaylists.retirerMorceau(playlist.id, m.id).catch((err) => signalerErreur(err.message)),
                            },
                          ]
                        : []
                      return (
                        <Fragment key={m.id}>
                          <tr
                            data-anim
                            data-ligne={m.id}
                            className={`${enCours ? 'tableau__ligne--active' : ''} ${m.id === signale ? 'tableau__ligne--signalee' : ''} ${reordonnable ? 'tableau__ligne--mobile' : ''} ${saisi ? 'tableau__ligne--saisie' : ''}`}
                            aria-current={enCours ? 'true' : undefined}
                            style={styleLigne(i)}
                            onPointerDown={(e) => demarrer(e, i)}
                          >
                            {/* Poignée : à saisir au doigt ; au clavier, flèches haut / bas */}
                            {reordonnable && (
                              <td className="tableau__poignee">
                                <button
                                  type="button"
                                  className="playlist__poignee"
                                  data-poignee={m.id}
                                  aria-label={t('playlist.deplacer', { titre: m.titre })}
                                  onKeyDown={(e) => {
                                    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') aFocaliser.current = m.id
                                    clavier(e, i, affiches.length)
                                  }}
                                >
                                  <Icone nom="deplacer" taille={18} />
                                </button>
                              </td>
                            )}
                            {/* Vignette du disque : ▶ au survol (toujours visible au doigt) */}
                            <td className="tableau__vignette-cellule">
                              <button
                                type="button"
                                className={`tableau__vignette ${enCours ? 'tableau__vignette--active' : ''}`}
                                onClick={() => (enCours ? lecteur.basculer() : lecteur.lire(affiches, i, { playlistId: playlist.id }))}
                                aria-label={joue ? t('lecteur.pauseTitre', { titre: m.titre }) : t('lecteur.ecouterTitre', { titre: m.titre })}
                              >
                                {disque?.thumb ? <img src={disque.thumb} alt="" loading="lazy" /> : <Vignette id={m.disqueId ?? m.id} texte={m.disqueTitre ?? m.titre} />}
                                <span className="tableau__vignette-icone" aria-hidden="true">
                                  <Icone nom={joue ? 'pause' : 'lecture'} taille={16} />
                                </span>
                              </button>
                            </td>
                            <th scope="row" className="tableau__titre">
                              {enCours && <Egaliseur actif={joue} />}
                              {m.titre}
                              <span className="tableau__sous-titre">
                                {m.artiste}
                                {/* Le disque (EP, album, maxi) : lien direct vers sa fiche. Son titre
                                    vient du morceau, ou à défaut de la fiche du disque chargée pour les filtres. */}
                                {(m.disqueTitre || disque?.title) && (
                                  <>
                                    {' · '}
                                    {m.disqueId ? <Link to={`/disque/${m.disqueId}`}>{m.disqueTitre || disque.title}</Link> : m.disqueTitre}
                                  </>
                                )}
                                {/* Playlist collaborative : qui a ajouté ce morceau */}
                                {collaborative && m.ajoutePar && <span className="playlist__ajoute-par"> · {t('playlist.collaborateurs.ajoutePar', { username: m.ajoutePar })}</span>}
                              </span>
                              {/* Téléphone : BPM, clé et enchaînement passent sous le titre */}
                              {(bpm || m.tonalite || qualite) && (
                                <span className="tableau__infos tableau__mobile">
                                  {bpm && <span className="tableau__mono">{bpm} BPM</span>}
                                  <PastilleCle cle={m.tonalite} />
                                  <PastilleEnchainement qualite={qualite} />
                                </span>
                              )}
                            </th>
                            <td className="tableau__ordi tableau__vinyle">
                              {vinyle ? (
                                m.disqueId ? <Link to={`/disque/${m.disqueId}`} className="tableau__lien">{vinyle}</Link> : vinyle
                              ) : (
                                <span className="tableau__doux">{peutEditer ? t('playlist.aAnalyser') : '—'}</span>
                              )}
                            </td>
                            {avecDonnees && (
                              <>
                                <td className="tableau__ordi tableau__bpm tableau__mono" title={m.sourceBpm ? t(`playlist.bpm.sources.${m.sourceBpm}`) : undefined}>
                                  {bpm ?? '—'}
                                </td>
                                <td className="tableau__ordi tableau__cle">{m.tonalite ? <PastilleCle cle={m.tonalite} /> : '—'}</td>
                              </>
                            )}
                            {montrerEnchainements && (
                              <td className="tableau__ordi tableau__suivant">
                                <PastilleEnchainement qualite={qualite} />
                              </td>
                            )}
                            <td className="tableau__actions">
                              <span className="tableau__boutons">
                                {utilisateur && <MenuPlaylist morceaux={[m]} titre={m.titre} />}
                                <BoutonPartager morceau={m} playlistId={playlist.id} />
                                {actionsLigne.length > 0 && <MenuActions libelle={t('playlist.actionsMorceau', { titre: m.titre })} actions={actionsLigne} />}
                              </span>
                            </td>
                          </tr>
                          {/* Correction du BPM : une ligne de formulaire sous le morceau */}
                          {edition === m.id && (
                            <tr className="tableau__edition">
                              <td colSpan={20}>
                                <FormulaireBpm
                                  morceau={m}
                                  onModifier={(v) => mesPlaylists.modifierBpm(playlist.id, m.id, v)}
                                  fermer={() => {
                                    setEdition(null)
                                    // Le focus revient au menu ⋯ de la ligne
                                    requestAnimationFrame(() => document.querySelector(`[data-ligne="${CSS.escape(m.id)}"] .menu-actions > button`)?.focus())
                                  }}
                                />
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {visibles.length < affiches.length && (
              <button type="button" className="btn playlist__suite" onClick={() => setTranches((n) => n + 1)}>
                {t('playlist.afficherPlus', { count: Math.min(TRANCHE, affiches.length - visibles.length) })}
              </button>
            )}

            {/* Annonce pour les lecteurs d'écran après un déplacement */}
            <p className="visuellement-cache" aria-live="polite">
              {annonce}
            </p>
          </div>
        </PanneauFiltres>
      )}
    </section>
  )
}
