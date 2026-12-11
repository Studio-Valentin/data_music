// =============================================================
// EtatErreur.jsx — Ce qu'on affiche quand un chargement a échoué (kit K10).
//
// Sans lui, une panne ressemblait à « 0 résultat » ou à « introuvable ».
// Il dit ce qui s'est passé et propose de réessayer.
//
// Utilisation :
//   const { donnees, erreur, recharger } = useChargement(...)
//   if (erreur) return <EtatErreur erreur={erreur} recharger={recharger} />
//
// Le message de l'erreur est une clé de traduction (ex. « erreurs.injoignable »,
// voir services/) ; si elle est inconnue, on affiche un message général.
// =============================================================
import { useTranslation } from 'react-i18next'
import EtatVide from './EtatVide'

export default function EtatErreur({ erreur, recharger, titre }) {
  const { t, i18n } = useTranslation()
  const cle = erreur?.message
  const texte = cle && i18n.exists(cle) ? t(cle) : t('erreurs.serveur')
  return (
    // role="alert" : le lecteur d'écran annonce l'erreur dès qu'elle apparaît
    <div role="alert">
      <EtatVide icone="alerte" titre={titre ?? t('erreurs.chargement')} texte={texte}>
        {recharger && (
          <button type="button" className="btn btn--plein" onClick={recharger}>
            {t('commun.reessayer')}
          </button>
        )}
      </EtatVide>
    </div>
  )
}
