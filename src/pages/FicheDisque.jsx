// =============================================================
// FicheDisque.jsx — Page détaillée d'un disque : /disque/:id
//
// Affiche : pochette, titre, artiste et label (liens vers leurs fiches),
// format, pays, année, genres, styles,
// boutons Collection / Wantlist, « Écouter le disque »,
// « Ajouter à une playlist », et la liste des morceaux.
// =============================================================
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { getDisque } from '../services/catalogue'
import useChargement from '../hooks/useChargement'
import useApparition from '../animations/useApparition'
import { useAuth } from '../context/AuthContext'
import { useListes } from '../context/ListesContext'
import Pochette from '../components/Pochette'
import BoutonEcoute from '../components/BoutonEcoute'
import BoutonsListe from '../components/BoutonsListe'
import NoteEtoiles from '../components/NoteEtoiles'
import Tracklist from '../components/Tracklist'
import MenuPlaylist from '../components/MenuPlaylist'
import { useLecteur } from '../context/LecteurContext'
import { morceauxDuDisque } from '../utils/morceaux'
import Chargement from '../components/Chargement'
import Icone from '../components/Icone'
import EtatErreur from '../components/EtatErreur'

export default function FicheDisque() {
  const { id } = useParams() // l'identifiant lu dans l'adresse
  const { t } = useTranslation()
  const { estConnecte } = useAuth()
  const { estDans, noteDe, noter } = useListes()
  const lecteur = useLecteur()

  const { donnees: disque, chargement, erreur, recharger } = useChargement(() => getDisque(id), [id])
  const conteneur = useApparition([chargement])

  if (chargement) return <Chargement />
  if (erreur) return <EtatErreur erreur={erreur} recharger={recharger} />
  if (!disque) return <p className="etat-vide">{t('disque.introuvable')}</p>

  // Tableau "étiquette → valeur" pour la liste d'informations.
  // Une information inconnue (fréquent chez Discogs) n'est pas affichée.
  const infos = [
    ['format', disque.format],
    ['pays', disque.country],
    ['annee', disque.year],
    ['genre', disque.genres.join(', ')],
    ['style', disque.styles.join(', ')],
    ['reference', disque.labels.map((l) => l.catno).filter(Boolean).join(', ')],
  ].filter(([, valeur]) => valeur)

  return (
    <article ref={conteneur} className="page fiche">
      <div className="fiche__haut">
        {/* Comme sur les cartes : le bouton ▶ apparaît au survol de la pochette
            (toujours visible sur écran tactile) et écoute tout le disque. */}
        <div data-anim className="fiche__pochette">
          <Pochette disque={disque} taille="grande" />
          <span className="fiche__pochette-ecoute">
            <BoutonEcoute disque={disque} />
          </span>
        </div>

        <div className="fiche__infos">
          <h1 data-anim>{disque.title}</h1>
          <p data-anim className="fiche__artiste">
            {/* Chaque artiste est un lien vers sa fiche */}
            {disque.artists.map((a, i) =>
              a.id ? (
                <Link key={a.id + i} to={`/artiste/${a.id}`}>
                  {a.name}
                </Link>
              ) : (
                <span key={a.name + i}>{a.name}</span>
              ),
            )}
          </p>
          {disque.labels.length > 0 && (
            <p data-anim>
              {t('disque.label')} :{' '}
              {disque.labels.map((l, i) => (
                <span key={l.name + i}>
                  {i > 0 && ', '}
                  {l.id ? <Link to={`/label/${l.id}`}>{l.name}</Link> : l.name}
                </span>
              ))}
            </p>
          )}

          {/* <dl> = liste de définitions : idéale pour des paires étiquette / valeur */}
          <dl data-anim className="fiche__details">
            {infos.map(([cle, valeur]) => (
              <div key={cle}>
                <dt>{t(`disque.${cle}`)}</dt>
                <dd>{valeur}</dd>
              </div>
            ))}
          </dl>

          <div data-anim>
            <BoutonsListe idDisque={disque.id} />
          </div>

          {/* Fiche Discogs : la source des informations, et ses éditions et prix */}
          {disque.discogs && (
            <p data-anim className="note-bas">
              <a href={disque.discogs} target="_blank" rel="noreferrer">
                {t('catalogue.voirSurDiscogs')} <Icone nom="externe" taille={14} className="icone-texte" />
              </a>
            </p>
          )}

          {/* Écoute et playlists : tout le disque d'un coup */}
          <div data-anim className="fiche__ecoute">
            <button type="button" className="btn btn--plein" onClick={() => lecteur.lire(morceauxDuDisque(disque))}>
              <Icone nom="lecture" taille={18} />
              {t('lecteur.ecouterDisque')}
            </button>
            <MenuPlaylist morceaux={morceauxDuDisque(disque)} libelle={t('playlists.menu.ajouterDisque')} />
          </div>

          {/* La note n'est proposée que si le disque est dans la collection */}
          {estConnecte && estDans('collection', disque.id) && (
            <div data-anim className="fiche__note">
              <span>{t('note.maNote')}</span>
              <NoteEtoiles note={noteDe(disque.id)} onNoter={(n) => noter(disque.id, n)} />
            </div>
          )}
        </div>
      </div>

      <Tracklist disque={disque} />
    </article>
  )
}
