// =============================================================
// AuthContext.jsx — Partage l'utilisateur connecté avec tout le site.
//
// Un "Context" React est comme une variable globale bien rangée :
// n'importe quel composant peut demander "qui est connecté ?"
// avec le hook useAuth(), sans faire passer l'info de parent en enfant.
// =============================================================
import { createContext, useContext, useEffect, useState } from 'react'
import * as auth from '../services/auth'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  // Au démarrage, on relit la session éventuellement enregistrée.
  const [utilisateur, setUtilisateur] = useState(() => auth.utilisateurCourant())

  // Crée le compte de démo au premier lancement (une seule fois).
  useEffect(() => {
    auth.initialiserDemo()
  }, [])

  // Appelle une action du service, met à jour "utilisateur" (ce qui ré-affiche
  // automatiquement les composants concernés) et renvoie l'utilisateur à jour.
  async function actualiser(action) {
    const u = await action()
    setUtilisateur(u)
    return u
  }

  const valeur = {
    utilisateur,
    estConnecte: Boolean(utilisateur),
    // true tant que le nouveau membre n'a pas choisi (ou passé) son username
    doitChoisirUsername: Boolean(utilisateur) && !utilisateur.username,
    inscription: (email, mdp) => actualiser(() => auth.inscription(email, mdp)),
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

  return <AuthContext.Provider value={valeur}>{children}</AuthContext.Provider>
}

// Hook à utiliser dans les composants : const { utilisateur } = useAuth()
// eslint-disable-next-line react/only-export-components
export function useAuth() {
  return useContext(AuthContext)
}
