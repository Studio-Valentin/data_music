// =============================================================
// Reseau.jsx — Compteurs « abonnés / abonnements » cliquables.
//
// Un clic ouvre une FENÊTRE avec la liste correspondante (photo,
// @username, bouton d'abonnement) et un champ pour y chercher quelqu'un :
// utile dès qu'on a beaucoup d'abonnés. La recherche se fait sur la liste
// déjà chargée (pas de nouvel appel au serveur à chaque lettre).
//
// Props :
//   profil : { username, abonnes, abonnements, contenuVisible }
//   children : éléments ajoutés à la suite des compteurs (ex. les demandes
//              d'abonnement, sur mon profil)
// =============================================================
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getAbonnements, getAbonnes } from '../services/social'
import useChargement from '../hooks/useChargement'
import ListeMembres from './ListeMembres'
import BoutonAbonnement from './BoutonAbonnement'
import Chargement from './Chargement'
import Fenetre from './Fenetre'
import Icone from './Icone'

const CHARGEURS = { abonnes: getAbonnes, abonnements: getAbonnements }

export default function Reseau({ profil, children }) {
  const { t } = useTranslation()
  const [ouverte, setOuverte] = useState(null) // 'abonnes' | 'abonnements' | null
  const [recherche, setRecherche] = useState('')
  const [version, setVersion] = useState(0) // +1 = recharger la liste
  const { donnees, chargement, erreur } = useChargement(
    () => (ouverte ? CHARGEURS[ouverte](profil.username) : Promise.resolve(null)),
    [ouverte, profil.username, profil.abonnes, profil.abonnements, version],
  )

  // Les usernames sont en minuscules ; « @nom » est accepté aussi.
  const q = recherche.trim().toLowerCase().replace(/^@/, '')
  const membres = (donnees ?? []).filter((m) => m.username.includes(q))

  function fermer() {
    setOuverte(null)
    setRecherche('')
  }

  return (
    <div className="reseau">
      <div className="reseau__compteurs">
        {['abonnes', 'abonnements'].map((liste) => (
          <button
            key={liste}
            type="button"
            className="reseau__compteur"
            aria-haspopup="dialog"
            disabled={!profil.contenuVisible}
            onClick={() => setOuverte(liste)}
          >
            {t(`social.${liste}`, { count: profil[liste] })}
          </button>
        ))}
        {children}
      </div>

      <Fenetre ouverte={Boolean(ouverte)} onFermer={fermer} titre={ouverte ? t(`social.${ouverte}`, { count: profil[ouverte] }) : ''}>
        <label className="champ-filtre fenetre__recherche">
          <Icone nom="recherche" taille={18} />
          <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder={t('social.rechercherMembre')} aria-label={t('social.rechercherMembre')} />
        </label>
        <div className="fenetre__liste">
          {chargement && !donnees ? (
            <Chargement />
          ) : erreur ? (
            <p className="note-bas">{t(erreur.message)}</p>
          ) : (
            <ListeMembres
              membres={membres}
              // Un clic sur un membre mène à son profil : la fenêtre se ferme
              onChoisir={fermer}
              vide={q ? t('social.aucunMembre', { q: recherche.trim() }) : undefined}
              action={(m) => <BoutonAbonnement petit membre={m} onChange={() => setVersion((v) => v + 1)} />}
            />
          )}
        </div>
      </Fenetre>
    </div>
  )
}
