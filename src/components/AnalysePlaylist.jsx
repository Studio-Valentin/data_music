// =============================================================
// AnalysePlaylist.jsx — « Analyser la playlist » (auteur et collaborateurs).
//
// Pour les morceaux incomplets, le serveur cherche :
//   - le VINYLE correspondant, sur Discogs ;
//   - le BPM et la TONALITÉ, sur GetSongBPM (sans jamais remplacer un BPM
//     venu de rekordbox ou saisi à la main).
// L'analyse tourne sur le serveur : on peut quitter la page, elle continue.
// Puis le membre choisit ce qu'il accepte : les vinyles « sûrs » et les BPM
// sont cochés d'office, les vinyles « à vérifier » non.
// =============================================================
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import { usePlaylists } from '../context/PlaylistsContext'
import { lancerAnalyse, suivreAnalyse } from '../services/playlists'
import { etatCatalogue } from '../services/catalogue'
import { MODE_API } from '../services/mode'
import useChargement from '../hooks/useChargement'
import Icone from './Icone'

const SUIVI_MS = 1500

// Ce qui est coché d'office
const choixParDefaut = (propositions) =>
  Object.fromEntries(propositions.map((p) => [p.morceauId, { vinyle: p.vinyle?.niveau === 'sur', bpm: Boolean(p.bpm) }]))

export default function AnalysePlaylist({ playlist }) {
  const { t } = useTranslation()
  const { utilisateur } = useAuth()
  const { appliquerAnalyse } = usePlaylists()
  const { donnees: services } = useChargement(() => etatCatalogue(), [])
  const [etat, setEtat] = useState(null) // réponse du serveur ({ etat: 'en_cours' | 'fini'… })
  const [choix, setChoix] = useState({}) // morceauId → { vinyle, bpm }
  const [message, setMessage] = useState(null) // { type, texte }
  const [envoi, setEnvoi] = useState(false)

  function recevoir(nouvel) {
    setEtat(nouvel)
    if (nouvel?.etat === 'fini') setChoix(choixParDefaut(nouvel.propositions))
    if (nouvel?.etat === 'erreur') setMessage({ type: 'erreur', texte: t(nouvel.erreur, { defaultValue: t('auth.erreurs.inconnue') }) })
  }

  // Une analyse déjà lancée (page quittée puis rouverte) ? On la reprend.
  useEffect(() => {
    let annule = false
    suivreAnalyse(utilisateur.id, playlist.id)
      .then((e) => !annule && e.etat !== 'aucun' && e.etat !== 'applique' && recevoir(e))
      .catch(() => {})
    return () => {
      annule = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playlist.id, utilisateur.id])

  // Pendant l'analyse, on redemande l'avancement régulièrement.
  useEffect(() => {
    if (etat?.etat !== 'en_cours') return
    const minuteur = setTimeout(() => {
      suivreAnalyse(utilisateur.id, playlist.id)
        .then(recevoir)
        .catch((e) => setMessage({ type: 'erreur', texte: t(e.message) }))
    }, SUIVI_MS)
    return () => clearTimeout(minuteur)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etat])

  // Sans Discogs ni GetSongBPM sur le serveur, rien à proposer
  const disponible = !MODE_API || services?.discogs || services?.bpm
  if (!disponible || playlist.morceaux.length === 0) return null

  async function lancer() {
    setMessage(null)
    try {
      recevoir(await lancerAnalyse(utilisateur.id, playlist.id))
    } catch (e) {
      setMessage({ type: 'erreur', texte: t(e.message, { defaultValue: t('auth.erreurs.inconnue') }) })
    }
  }

  async function appliquer() {
    setEnvoi(true)
    try {
      const liste = etat.propositions
        .map((p) => ({ morceauId: p.morceauId, vinyle: Boolean(p.vinyle && choix[p.morceauId]?.vinyle), bpm: Boolean(p.bpm && choix[p.morceauId]?.bpm) }))
        .filter((c) => c.vinyle || c.bpm)
      const { bilan } = await appliquerAnalyse(playlist.id, liste)
      setEtat(null)
      const textes = [t('playlist.analyse.bilan', { vinyles: bilan.vinyles, bpm: bilan.bpm })]
      if (bilan.doublons) textes.push(t('playlist.analyse.doublons', { count: bilan.doublons }))
      setMessage({ type: 'succes', texte: textes.join(' ') })
    } catch (e) {
      setMessage({ type: 'erreur', texte: t(e.message, { defaultValue: t('auth.erreurs.inconnue') }) })
    } finally {
      setEnvoi(false)
    }
  }

  const basculer = (id, champ) => setChoix((c) => ({ ...c, [id]: { ...c[id], [champ]: !c[id]?.[champ] } }))
  const toutCocher = (valeur) =>
    setChoix(Object.fromEntries(etat.propositions.map((p) => [p.morceauId, { vinyle: valeur && Boolean(p.vinyle), bpm: valeur && Boolean(p.bpm) }])))
  const nbCoches = etat?.propositions?.filter((p) => (p.vinyle && choix[p.morceauId]?.vinyle) || (p.bpm && choix[p.morceauId]?.bpm)).length ?? 0
  const avecBpm = etat?.propositions?.some((p) => p.bpm)
  const valeurBpm = (b) => [b.bpm && Math.round(b.bpm), b.tonalite].filter(Boolean).join(' · ')

  return (
    <section className="analyse" aria-labelledby="analyse-titre">
      {(!etat || ['erreur', 'aucun', 'applique'].includes(etat.etat)) && (
        <div className="analyse__depart">
          <button type="button" className="btn" onClick={lancer}>
            <Icone nom="recherche" taille={18} />
            {t('playlist.analyse.bouton')}
          </button>
          <p className="note-bas" id="analyse-titre">
            {t(MODE_API ? 'playlist.analyse.explication' : 'playlist.analyse.explicationDemo')}
          </p>
        </div>
      )}

      {etat?.etat === 'en_cours' && (
        <div role="status" className="analyse__progression">
          <p id="analyse-titre">{t('playlist.analyse.enCours', { fait: etat.fait, total: etat.total })}</p>
          <progress max={Math.max(1, etat.total)} value={etat.fait} />
          <p className="note-bas">{t('playlist.analyse.quitter')}</p>
        </div>
      )}

      {etat?.etat === 'fini' && (
        <div className="analyse__resultats">
          <h2 id="analyse-titre">{t('playlist.analyse.titre')}</h2>
          {etat.avertissements?.map((a) => (
            <p key={a} className="note-bas">
              {t(`playlist.analyse.avertissements.${a}`)}
            </p>
          ))}
          {etat.propositions.length === 0 ? (
            <p>{t('playlist.analyse.rien', { count: etat.total })}</p>
          ) : (
            <>
              <p className="note-bas">
                {t('playlist.analyse.resume', { count: etat.propositions.length, total: etat.total })}{' '}
                <span className="analyse__cocher">
                  <button type="button" className="btn btn--lien btn--petit" onClick={() => toutCocher(true)}>
                    {t('playlist.analyse.toutCocher')}
                  </button>
                  <button type="button" className="btn btn--lien btn--petit" onClick={() => toutCocher(false)}>
                    {t('playlist.analyse.toutDecocher')}
                  </button>
                </span>
              </p>
              <ul className="import-lignes analyse__liste">
                {etat.propositions.map((p) => (
                  <li key={p.morceauId}>
                    <span className="case__libelle">
                      {p.titre}
                      <span className="tracklist__sous-titre"> {p.artiste}</span>
                    </span>
                    {p.vinyle && (
                      <label className="case import-vinyle">
                        <input type="checkbox" checked={Boolean(choix[p.morceauId]?.vinyle)} onChange={() => basculer(p.morceauId, 'vinyle')} />
                        <span>
                          <Icone nom="disque" taille={14} className="icone-texte" /> {t(`importer.niveaux.${p.vinyle.niveau}`)} : {p.vinyle.disqueTitre} — {p.vinyle.artistes} ({p.vinyle.position}, {p.vinyle.pisteTitre}
                          {p.vinyle.annee ? `, ${p.vinyle.annee}` : ''})
                        </span>
                      </label>
                    )}
                    {p.bpm && (
                      <label className="case import-vinyle">
                        <input type="checkbox" checked={Boolean(choix[p.morceauId]?.bpm)} onChange={() => basculer(p.morceauId, 'bpm')} />
                        <span>
                          <Icone nom="filtre" taille={14} className="icone-texte" /> {t('playlist.analyse.bpm', { valeur: valeurBpm(p.bpm) })}
                        </span>
                      </label>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
          {etat.restants > 0 && <p className="note-bas">{t('playlist.analyse.restants', { count: etat.restants })}</p>}
          {/* Lien demandé par GetSongBPM en échange de ses données */}
          {avecBpm && (
            <p className="note-bas">
              {t('playlist.analyse.sourceBpm')}{' '}
              <a href="https://getsongbpm.com" target="_blank" rel="noreferrer">
                GetSongBPM
              </a>
            </p>
          )}
          <div className="profil__actions">
            {etat.propositions.length > 0 && (
              <button type="button" className="btn btn--plein" disabled={nbCoches === 0 || envoi} onClick={appliquer}>
                {envoi ? t('commun.chargement') : t('playlist.analyse.appliquer', { count: nbCoches })}
              </button>
            )}
            <button type="button" className="btn btn--lien" disabled={envoi} onClick={() => setEtat(null)}>
              {t(etat.propositions.length ? 'playlist.analyse.ignorer' : 'playlist.analyse.fermer')}
            </button>
          </div>
        </div>
      )}

      {message && (
        <p className={`message message--${message.type}`} role={message.type === 'erreur' ? 'alert' : 'status'}>
          {message.texte}
        </p>
      )}
    </section>
  )
}
