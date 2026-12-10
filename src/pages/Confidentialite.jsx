// =============================================================
// Confidentialite.jsx — Confidentialité et conditions (/confidentialite).
//
// Ouverte à tous. Les règles de l'API YouTube exigent cette page, avec un
// lien vers leurs conditions d'utilisation et vers les règles de
// confidentialité de Google. Si Moodio enregistre une donnée de plus ou
// appelle un nouveau service, le texte est à mettre à jour ici
// (src/i18n/locales, clé "legal").
// =============================================================
import { useTranslation } from 'react-i18next'
import { MODE_API } from '../services/mode'
import useApparition from '../animations/useApparition'

const LIENS_YOUTUBE = [
  { cle: 'legal.liens.youtube', url: 'https://www.youtube.com/t/terms' },
  { cle: 'legal.liens.google', url: 'https://policies.google.com/privacy' },
]

export default function Confidentialite() {
  const { t } = useTranslation()
  const sections = t('legal.sections', { returnObjects: true })
  const conteneur = useApparition([])
  return (
    <section ref={conteneur} className="page page--etroite legal">
      <h1 data-anim>{t('legal.titre')}</h1>
      <p data-anim className="page__intro">
        {t('legal.intro')}
      </p>
      {!MODE_API && <p className="note-bas">{t('legal.demo')}</p>}
      {sections.map((s) => (
        <div key={s.titre} data-anim>
          <h2>{s.titre}</h2>
          <p>{s.texte}</p>
          {s.liensYouTube && (
            <ul>
              {LIENS_YOUTUBE.map((l) => (
                <li key={l.url}>
                  <a href={l.url} target="_blank" rel="noreferrer">
                    {t(l.cle)}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </section>
  )
}
