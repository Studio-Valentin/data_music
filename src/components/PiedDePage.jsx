// =============================================================
// PiedDePage.jsx — Bas de page.
//
// Quand le catalogue vient de Discogs, leur conditions d'utilisation de
// l'API demandent d'afficher « Data provided by Discogs », avec un lien
// vers leur site : c'est ici, sur toutes les pages.
// =============================================================
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { MODE_API } from '../services/mode'
import { etatCatalogue } from '../services/catalogue'
import useChargement from '../hooks/useChargement'

export default function PiedDePage() {
  const { t } = useTranslation()
  const { donnees: etat } = useChargement(() => etatCatalogue(), [])
  const discogs = Boolean(etat?.discogs)
  return (
    <footer className="pied">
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
        <p>{t(MODE_API ? 'pied.api' : 'pied.demo')}</p>
      )}
      <p className="note-bas">{t(discogs ? 'pied.discogsNote' : 'pied.discogs')}</p>
      <p className="note-bas">
        <Link to="/confidentialite">{t('legal.titre')}</Link>
      </p>
    </footer>
  )
}
