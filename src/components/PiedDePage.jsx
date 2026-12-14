// =============================================================
// PiedDePage.jsx — Bas de page.
//
// Quand le catalogue vient de Discogs, leur conditions d'utilisation de
// l'API demandent d'afficher « Data provided by Discogs », avec un lien
// vers leur site : c'est ici, sur toutes les pages. GetSongBPM demande de
// même un lien vers son site, en échange des BPM et tonalités (« backlink »
// déclaré chez GetSongBPM : https://moodio.edwrd.fr/credits.html, page sans
// « nofollow »).
// =============================================================
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { etatCatalogue } from '../services/catalogue'
import useChargement from '../hooks/useChargement'
import { useAuth } from '../context/AuthContext'
import { Asterisque } from './Logo.jsx'
import ChoixTheme from './ChoixTheme.jsx'
import { OUVRIR_AVIS } from '../utils/navigation'

export default function PiedDePage() {
  const { t } = useTranslation()
  const { utilisateur } = useAuth()
  const { donnees: etat } = useChargement(() => etatCatalogue(), [])
  const discogs = Boolean(etat?.discogs)
  return (
    <footer className="pied">
      <div className="pied__interieur">
        <Asterisque taille={18} className="pied__marque" />
        <div className="pied__mentions">
          {discogs ? (
            <p>
              {/* Mention demandée par Discogs : on la garde en anglais, telle quelle */}
              Data provided by{' '}
              <a href="https://www.discogs.com" target="_blank" rel="noreferrer">
                Discogs
              </a>
              .
            </p>
          ) : (
            <p>{t('pied.api')}</p>
          )}
          <p className="note-bas">{t(discogs ? 'pied.discogsNote' : 'pied.discogs')}</p>
          {/* Lien demandé par GetSongBPM en échange de ses données (BPM, tonalités).
              Toujours affiché : GetSongBPM le vérifie avant de donner la clé. */}
          <p className="note-bas">
            {t('pied.bpm')}{' '}
            <a href="https://getsongbpm.com" target="_blank" rel="noreferrer">
              GetSongBPM
            </a>
          </p>
        </div>
        <p className="pied__liens">
          <Link to="/confidentialite">{t('legal.titre')}</Link>
          {/* Page HTML simple, hors de React (lien déclaré à GetSongBPM) */}
          <a href="/credits.html">{t('pied.credits')}</a>
          {/* Même fenêtre que le bouton flottant « Avis » (voir Retour.jsx) : membres seulement */}
          {utilisateur && (
            <button type="button" className="btn btn--lien" onClick={() => window.dispatchEvent(new Event(OUVRIR_AVIS))}>
              {t('pied.avis')}
            </button>
          )}
        </p>
        <ChoixTheme />
      </div>
    </footer>
  )
}
