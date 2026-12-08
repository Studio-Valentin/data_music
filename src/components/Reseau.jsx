// =============================================================
// Reseau.jsx — Compteurs « abonnés / abonnements » cliquables : un clic
// ouvre la liste correspondante (photo, @username, bouton d'abonnement).
// =============================================================
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getAbonnements, getAbonnes } from '../services/social'
import useChargement from '../hooks/useChargement'
import ListeMembres from './ListeMembres'
import BoutonAbonnement from './BoutonAbonnement'
import Chargement from './Chargement'

const CHARGEURS = { abonnes: getAbonnes, abonnements: getAbonnements }

export default function Reseau({ profil }) {
  const { t } = useTranslation()
  const [ouverte, setOuverte] = useState(null) // 'abonnes' | 'abonnements' | null
  const [version, setVersion] = useState(0) // +1 = recharger la liste
  const { donnees, chargement, erreur } = useChargement(
    () => (ouverte ? CHARGEURS[ouverte](profil.username) : Promise.resolve(null)),
    [ouverte, profil.username, profil.abonnes, profil.abonnements, version],
  )

  return (
    <div className="reseau">
      <div className="reseau__compteurs">
        {['abonnes', 'abonnements'].map((liste) => (
          <button
            key={liste}
            type="button"
            className="reseau__compteur"
            aria-expanded={ouverte === liste}
            disabled={!profil.contenuVisible}
            onClick={() => setOuverte(ouverte === liste ? null : liste)}
          >
            {t(`social.${liste}`, { count: profil[liste] })}
          </button>
        ))}
      </div>
      {ouverte && (
        <div className="reseau__liste">
          {chargement && !donnees ? (
            <Chargement />
          ) : erreur ? (
            <p className="note-bas">{t(erreur.message)}</p>
          ) : (
            <ListeMembres membres={donnees ?? []} action={(m) => <BoutonAbonnement petit membre={m} onChange={() => setVersion((v) => v + 1)} />} />
          )}
        </div>
      )}
    </div>
  )
}
