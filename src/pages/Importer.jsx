// =============================================================
// Importer.jsx — Importer des playlists (/playlists/importer).
//
// Deux sources : un fichier rekordbox, ou le lien d'une playlist YouTube.
// Trois étapes :
//   1. 'fichier'   déposer le fichier XML (lu dans le navigateur),
//                  ou coller le lien d'une playlist YouTube
//   2. 'choix'     cocher les playlists à importer (rekordbox seulement)
//   3. 'apercu'    vérifier les morceaux, et les vinyles retrouvés
// Puis les playlists sont créées, privées.
// =============================================================
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { usePlaylists } from '../context/PlaylistsContext'
import { rechercherDisques } from '../services/catalogue'
import { etatYouTube, lirePlaylistYouTube } from '../services/youtube'
import { MODE_API } from '../services/mode'
import useChargement from '../hooks/useChargement'
import { lireFichierRekordbox, playlistsDe } from '../utils/rekordbox'
import { preparerCatalogue, relierAuVinyle, trouverVinyle } from '../utils/vinyle'
import useApparition from '../animations/useApparition'
import Icone from '../components/Icone'

const LIGNES = 100 // morceaux affichés par playlist dans l'aperçu (les autres sont importés aussi)

// Une branche de l'arborescence : dossier (avec ses enfants) ou playlist (case à cocher).
function Branche({ noeud, choisies, basculer }) {
  const { t } = useTranslation()
  if (noeud.type === 'dossier') {
    return (
      <li>
        <details open>
          <summary>
            <Icone nom="dossier" taille={16} className="icone-texte" /> {noeud.nom}
          </summary>
          <ul className="import-arbre">
            {noeud.enfants.map((e, i) => (
              <Branche key={i} noeud={e} choisies={choisies} basculer={basculer} />
            ))}
          </ul>
        </details>
      </li>
    )
  }
  return (
    <li>
      <label className="case">
        <input type="checkbox" checked={choisies.has(noeud.id)} onChange={() => basculer(noeud.id)} />
        <span className="case__libelle">{noeud.nom}</span>
        <span className="case__nombre">{t('playlists.nbMorceaux', { count: noeud.morceaux.length })}</span>
      </label>
    </li>
  )
}

export default function Importer() {
  const { t } = useTranslation()
  const { creer } = usePlaylists()
  const [etape, setEtape] = useState('fichier')
  const [arbre, setArbre] = useState([])
  const [sansMorceaux, setSansMorceaux] = useState(0) // playlists écartées (morceaux absents du fichier)
  const [choisies, setChoisies] = useState(new Set()) // identifiants des playlists cochées
  const [apercu, setApercu] = useState([]) // [{ …playlist, lignes: [{ morceau, vinyle, garder, relier }] }]
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)
  const [survol, setSurvol] = useState(false)
  const [creees, setCreees] = useState([])
  const [source, setSource] = useState('rekordbox') // ou 'youtube'
  const [lien, setLien] = useState('')
  const { donnees: etatYT } = useChargement(() => etatYouTube(), [])
  const conteneur = useApparition([etape])

  // ---------- 1. Fichier ----------
  async function choisirFichier(fichier) {
    if (!fichier) return
    setErreur('')
    setEnCours(true)
    try {
      const { arbre: lu, sansMorceaux: ecartees } = await lireFichierRekordbox(fichier)
      setArbre(lu)
      setSansMorceaux(ecartees)
      const toutes = playlistsDe(lu)
      setChoisies(new Set(toutes.length === 1 ? [toutes[0].id] : []))
      setEtape('choix')
    } catch (e) {
      setErreur(t(e.message, { defaultValue: t('importer.erreurs.lecture') }))
    } finally {
      setEnCours(false)
    }
  }

  // ---------- 2. Choix ----------
  function basculer(id) {
    const suite = new Set(choisies)
    if (!suite.delete(id)) suite.add(id)
    setChoisies(suite)
  }
  // Cherche les vinyles correspondants, puis affiche l'aperçu.
  async function montrerApercu(playlists, provenance) {
    const catalogue = preparerCatalogue(await rechercherDisques(''))
    setApercu(
      playlists.map((p) => ({
        ...p,
        lignes: p.morceaux.map((morceau) => {
          const vinyle = trouverVinyle(morceau, catalogue)
          return { morceau, vinyle, garder: true, relier: vinyle?.niveau === 'sur' }
        }),
      })),
    )
    setSource(provenance)
    setEtape('apercu')
  }
  async function preparer() {
    setEnCours(true)
    try {
      await montrerApercu(
        playlistsDe(arbre).filter((p) => choisies.has(p.id)),
        'rekordbox',
      )
    } finally {
      setEnCours(false)
    }
  }

  // ---------- YouTube : directement à l'aperçu ----------
  async function lireYouTube(e) {
    e.preventDefault()
    setErreur('')
    setEnCours(true)
    try {
      const { nom, morceaux, ignores } = await lirePlaylistYouTube(lien)
      setCreees([])
      await montrerApercu([{ id: 'youtube', nom, morceaux, ignores }], 'youtube')
    } catch (err) {
      setErreur(t(err.message, { defaultValue: t('auth.erreurs.inconnue') }))
    } finally {
      setEnCours(false)
    }
  }

  // ---------- 3. Aperçu ----------
  function changer(idPlaylist, index, changement) {
    setApercu((liste) =>
      liste.map((p) => (p.id === idPlaylist ? { ...p, lignes: p.lignes.map((l, i) => (i === index ? { ...l, ...changement } : l)) } : p)),
    )
  }
  const aImporter = apercu.filter((p) => p.lignes.some((l) => l.garder))

  async function importer() {
    setErreur('')
    setEnCours(true)
    try {
      for (const p of aImporter) {
        // Relié à un vinyle, un morceau YouTube garde sa vidéo.
        const morceaux = p.lignes
          .filter((l) => l.garder)
          .map((l) => (l.relier ? { ...relierAuVinyle(l.morceau, l.vinyle), videoId: l.morceau.videoId ?? null } : l.morceau))
        // Deux morceaux reliés à la même piste de vinyle n'en font plus qu'un (le premier).
        const uniques = morceaux.filter((m, i) => morceaux.findIndex((x) => x.id === m.id) === i)
        const creee = await creer(p.nom, uniques, source)
        setCreees((c) => [...c, creee])
        // Retirée de l'aperçu : en cas d'échec ensuite, « Importer » ne la recrée pas.
        setApercu((liste) => liste.filter((x) => x.id !== p.id))
      }
      setEtape('fini')
    } catch (e) {
      setErreur(t(e.message, { defaultValue: t('auth.erreurs.inconnue') }))
    } finally {
      setEnCours(false)
    }
  }

  const listeCreees = creees.length > 0 && (
    <ul className="import-creees">
      {creees.map((p) => (
        <li key={p.id}>
          <Icone nom="valider" taille={16} className="icone-texte" /> <Link to={`/playlist/${p.id}`}>{p.nom}</Link> — {t('playlists.nbMorceaux', { count: p.morceaux.length })}
        </li>
      ))}
    </ul>
  )

  return (
    <section ref={conteneur} className="page import">
      <h1 data-anim>{t('importer.titre')}</h1>
      {etape !== 'fini' && (
        <p data-anim className="page__intro">
          {t(etape === 'apercu' && source === 'youtube' ? 'importer.etapes.apercuYoutube' : `importer.etapes.${etape}`)}
        </p>
      )}

      {erreur && (
        <p className="message message--erreur" role="alert">
          {erreur}
        </p>
      )}

      {etape === 'fichier' && (
        <>
          <label
            data-anim
            className={`import-zone ${survol ? 'import-zone--survol' : ''}`}
            onDragOver={(e) => {
              e.preventDefault()
              setSurvol(true)
            }}
            onDragLeave={() => setSurvol(false)}
            onDrop={(e) => {
              e.preventDefault()
              setSurvol(false)
              choisirFichier(e.dataTransfer.files[0])
            }}
          >
            <input
              type="file"
              accept=".xml,text/xml,application/xml"
              className="visuellement-cache"
              disabled={enCours}
              onChange={(e) => {
                choisirFichier(e.target.files[0])
                e.target.value = ''
              }}
            />
            <strong>{enCours ? t('commun.chargement') : t('importer.deposer')}</strong>
            <span>{t('importer.ouChoisir')}</span>
          </label>
          <p data-anim className="note-bas">
            {t('importer.comment')}
          </p>
          <p data-anim className="note-bas">
            <Icone nom="prive" taille={14} className="icone-texte" /> {t('importer.prive')}
          </p>

          {etatYT?.youtube && (
            <form data-anim className="import-youtube" onSubmit={lireYouTube} noValidate>
              <h2>{t('importer.youtube.titre')}</h2>
              <label className="champ">
                <span>{t('importer.youtube.libelle')}</span>
                <span className="import-youtube__ligne">
                  <input type="url" inputMode="url" placeholder="https://youtube.com/playlist?list=…" value={lien} onChange={(e) => setLien(e.target.value)} />
                  <button type="submit" className="btn btn--plein" disabled={!lien.trim() || enCours}>
                    {enCours ? t('commun.chargement') : t('importer.youtube.bouton')}
                  </button>
                </span>
              </label>
              <p className="note-bas">{t(MODE_API ? 'importer.youtube.aide' : 'importer.youtube.demo')}</p>
              <p className="note-bas">
                {t('importer.youtube.conditions')}{' '}
                <a href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">
                  {t('legal.liens.youtube')}
                </a>
                {' · '}
                <Link to="/confidentialite">{t('legal.titre')}</Link>
              </p>
            </form>
          )}
        </>
      )}

      {etape === 'choix' && (
        <>
          {sansMorceaux > 0 && (
            <p data-anim className="message" role="status">
              {t('importer.sansMorceaux', { count: sansMorceaux })}
            </p>
          )}
          <ul className="import-arbre" data-anim>
            {arbre.map((n, i) => (
              <Branche key={i} noeud={n} choisies={choisies} basculer={basculer} />
            ))}
          </ul>
          <div className="profil__actions">
            <button type="button" className="btn btn--plein" disabled={choisies.size === 0 || enCours} onClick={preparer}>
              {t('importer.continuer', { count: choisies.size })}
            </button>
            <button type="button" className="btn btn--lien" onClick={() => setEtape('fichier')}>
              {t('importer.autreFichier')}
            </button>
          </div>
        </>
      )}

      {etape === 'apercu' && (
        <>
          {listeCreees}
          {apercu.map((p, rang) => (
            <details key={p.id} className="import-playlist" open={rang === 0}>
              <summary>
                <strong>{p.nom}</strong> — {t('playlists.nbMorceaux', { count: p.lignes.filter((l) => l.garder).length })}
                {p.lignes.some((l) => l.vinyle) && <> · {t('importer.vinyles', { count: p.lignes.filter((l) => l.vinyle).length })}</>}
              </summary>
              {p.ignores > 0 && <p className="note-bas">{t(source === 'youtube' ? 'importer.youtube.ignores' : 'importer.ignores', { count: p.ignores })}</p>}
              <ul className="import-lignes">
                {p.lignes.slice(0, LIGNES).map((l, i) => (
                  <li key={l.morceau.id} className={l.garder ? '' : 'import-ligne--retiree'}>
                    <label className="case">
                      <input type="checkbox" checked={l.garder} onChange={() => changer(p.id, i, { garder: !l.garder })} />
                      <span className="case__libelle">
                        {l.morceau.titre}
                        <span className="tracklist__sous-titre"> {l.morceau.artiste}</span>
                      </span>
                      <span className="bpm">{[l.morceau.bpm && Math.round(l.morceau.bpm), l.morceau.tonalite].filter(Boolean).join(' · ')}</span>
                    </label>
                    {l.vinyle && l.garder && (
                      <label className="case import-vinyle">
                        <input type="checkbox" checked={l.relier} onChange={() => changer(p.id, i, { relier: !l.relier })} />
                        <span>
                          <Icone nom="disque" taille={14} className="icone-texte" /> {t(`importer.niveaux.${l.vinyle.niveau}`)} : {l.vinyle.disque.title} ({l.vinyle.piste.position}, {l.vinyle.piste.title})
                        </span>
                      </label>
                    )}
                  </li>
                ))}
              </ul>
              {p.lignes.length > LIGNES && <p className="note-bas">{t('importer.suite', { count: p.lignes.length - LIGNES })}</p>}
            </details>
          ))}
          <div className="profil__actions">
            <button type="button" className="btn btn--plein" disabled={aImporter.length === 0 || enCours} onClick={importer}>
              {enCours ? t('commun.chargement') : t('importer.importer', { count: aImporter.length })}
            </button>
            <button type="button" className="btn btn--lien" disabled={enCours} onClick={() => setEtape(source === 'youtube' ? 'fichier' : 'choix')}>
              {t(source === 'youtube' ? 'importer.youtube.retour' : 'importer.retour')}
            </button>
          </div>
        </>
      )}

      {etape === 'fini' && (
        <div role="status">
          <p className="message message--succes">{t('importer.fini', { count: creees.length })}</p>
          {listeCreees}
          <Link to="/playlists" className="btn btn--plein">
            {t('playlists.titre')}
          </Link>
        </div>
      )}
    </section>
  )
}
