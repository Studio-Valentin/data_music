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
import BoutonsListe from '../components/BoutonsListe'
import NoteEtoiles from '../components/NoteEtoiles'
import Tracklist from '../components/Tracklist'
import MenuPlaylist from '../components/MenuPlaylist'
import { useLecteur } from '../context/LecteurContext'
import { morceauxDuDisque } from '../utils/morceaux'
import Chargement from '../components/Chargement'

export default function FicheDisque() {
  const { id } = useParams() // l'identifiant lu dans l'adresse
  const { t } = useTranslation()
  const { estConnecte } = useAuth()
  const { estDans, noteDe, noter } = useListes()
  const lecteur = useLecteur()

  const { donnees: disque, chargement } = useChargement(() => getDisque(id), [id])
  const conteneur = useApparition([chargement])

  if (chargement) return <Chargement />
  if (!disque) return <p className="etat-vide">{t('disque.introuvable')}</p>

  // Tableau "étiquette → valeur" pour la liste d'informations.
  const infos = [
    ['format', disque.format],
    ['pays', disque.country],
    ['annee', disque.year],
    ['genre', disque.genres.join(', ')],
    ['style', disque.styles.join(', ')],
    ['reference', disque.labels.map((l) => l.catno).join(', ')],
  ]

  return (
    <article ref={conteneur} className="page fiche">
      <div className="fiche__haut">
        <div data-anim>
          <Pochette disque={disque} taille="grande" />
        </div>

        <div className="fiche__infos">
          <h1 data-anim>{disque.title}</h1>
          <p data-anim className="fiche__artiste">
            {/* Chaque artiste est un lien vers sa fiche */}
            {disque.artists.map((a) => (
              <Link key={a.id} to={`/artiste/${a.id}`}>
                {a.name}
              </Link>
            ))}
          </p>
          <p data-anim>
            {t('disque.label')} :{' '}
            {disque.labels.map((l) => (
              <Link key={l.id} to={`/label/${l.id}`}>
                {l.name}
              </Link>
            ))}
          </p>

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

          {/* Écoute et playlists : tout le disque d'un coup */}
          <div data-anim className="fiche__ecoute">
            <button type="button" className="btn btn--plein" onClick={() => lecteur.lire(morceauxDuDisque(disque))}>
              ▶ {t('lecteur.ecouterDisque')}
            </button>
            <MenuPlaylist morceaux={morceauxDuDisque(disque)} libelle={`+ ${t('playlists.menu.ajouterDisque')}`} />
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
