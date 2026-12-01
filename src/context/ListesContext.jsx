// =============================================================
// ListesContext.jsx — Partage la collection et la wantlist
// de l'utilisateur connecté avec tout le site.
//
// Exemple d'usage dans un composant :
//   const { estDans, ajouter } = useListes()
//   estDans('wantlist', idDisque)  → true / false
//   ajouter('collection', idDisque)
// =============================================================
import { createContext, useContext, useEffect, useState } from 'react'
import * as listes from '../services/listes'
import { useAuth } from './AuthContext'

const ListesContext = createContext(null)
const VIDE = { collection: [], wantlist: [] }

export function ListesProvider({ children }) {
  const { utilisateur } = useAuth()
  const [donnees, setDonnees] = useState(VIDE)
  const [chargement, setChargement] = useState(false)
  const userId = utilisateur?.id

  // Quand l'utilisateur change (connexion / déconnexion), on recharge ses listes.
  useEffect(() => {
    let annule = false // évite d'afficher les listes d'un ancien utilisateur
    async function charger() {
      if (!userId) {
        setDonnees(VIDE)
        return
      }
      setChargement(true)
      const resultat = await listes.getListes(userId)
      if (!annule) {
        setDonnees(resultat)
        setChargement(false)
      }
    }
    charger()
    return () => {
      annule = true
    }
  }, [userId])

  // Petite fonction utilitaire : appelle un service puis enregistre le résultat.
  const executer = async (action) => setDonnees(await action())

  const valeur = {
    ...donnees,
    chargement,
    estDans: (liste, id) => donnees[liste].some((e) => e.id === id),
    noteDe: (id) => donnees.collection.find((e) => e.id === id)?.note ?? 0,
    ajouter: (liste, id) => executer(() => listes.ajouter(userId, liste, id)),
    retirer: (liste, id) => executer(() => listes.retirer(userId, liste, id)),
    noter: (id, note) => executer(() => listes.noter(userId, id, note)),
    deplacerVersCollection: (id) => executer(() => listes.deplacerVersCollection(userId, id)),
  }

  return <ListesContext.Provider value={valeur}>{children}</ListesContext.Provider>
}

// eslint-disable-next-line react/only-export-components
export function useListes() {
  return useContext(ListesContext)
}
