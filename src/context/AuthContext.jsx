// =============================================================
// AuthContext.jsx — Partage l'utilisateur connecté avec tout le site.
//
// Un "Context" React est comme une variable globale bien rangée :
// n'importe quel composant peut demander "qui est connecté ?"
// avec le hook useAuth(), sans faire passer l'info de parent en enfant.
// =============================================================
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import * as auth from '../services/auth'
import Chargement from '../components/Chargement'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [utilisateur, setUtilisateur] = useState(null)
  // 'chargement'  on demande qui est connecté
  // 'pret'        on sait
  // 'injoignable' le serveur ne répond pas : ce n'est PAS la même chose que
  //               "déconnecté", on propose donc de réessayer
  const [etat, setEtat] = useState('chargement')

  // Au démarrage : qui est connecté ?
  const chargerSession = useCallback(
    () =>
      auth.chargerSession().then(
        (u) => {
          setUtilisateur(u)
          setEtat('pret')
        },
        () => setEtat('injoignable'),
      ),
    [],
  )
  useEffect(() => {
    chargerSession()
  }, [chargerSession])

  // Session expirée, ou changée dans un autre onglet (voir services/api/client.js)
  useEffect(() => {
    const changer = (e) => setUtilisateur(e.detail)
    window.addEventListener('moodio:session', changer)
    return () => window.removeEventListener('moodio:session', changer)
  }, [])

  // Appelle une action du service, met à jour "utilisateur" (ce qui ré-affiche
  // automatiquement les composants concernés) et renvoie l'utilisateur à jour.
  async function actualiser(action) {
    const u = await action()
    setUtilisateur(u)
    setEtat('pret')
    return u
  }

  const valeur = {
    utilisateur,
    injoignable: etat === 'injoignable',
    reessayer: chargerSession,
    estConnecte: Boolean(utilisateur),
    // true tant que le nouveau membre n'a pas choisi (ou passé) son username
    doitChoisirUsername: Boolean(utilisateur) && !utilisateur.username,
    inscription: (email, mdp, invitation) => actualiser(() => auth.inscription(email, mdp, invitation)),
    connexion: (email, mdp) => actualiser(() => auth.connexion(email, mdp)),
    connexionFournisseur: (f) => actualiser(() => auth.connexionFournisseur(f)),
    definirUsername: (nom) => actualiser(() => auth.definirUsername(nom)),
    passerUsername: () => actualiser(() => auth.passerUsername()),
    modifierProfil: (changements) => actualiser(() => auth.modifierProfil(changements)),
    verifierUsername: auth.verifierUsername,
    motDePasseOublie: auth.motDePasseOublie,
    changerMotDePasse: auth.changerMotDePasse,
    deconnexion: async () => {
      await auth.deconnexion()
      setUtilisateur(null)
    },
    supprimerCompte: async () => {
      await auth.supprimerCompte()
      setUtilisateur(null)
    },
  }

  return <AuthContext.Provider value={valeur}>{etat === 'chargement' ? <Chargement /> : children}</AuthContext.Provider>
}

// Hook à utiliser dans les composants : const { utilisateur } = useAuth()
// eslint-disable-next-line react/only-export-components
export function useAuth() {
  return useContext(AuthContext)
}
