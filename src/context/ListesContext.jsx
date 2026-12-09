// =============================================================
// ListesContext.jsx — Partage la collection et la wantlist
// de l'utilisateur connecté avec tout le site.
//
// Exemple d'usage dans un composant :
//   const { estDans, ajouter } = useListes()
//   estDans('wantlist', idDisque)  → true / false
//   ajouter('collection', idDisque)
// =============================================================
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import * as listes from '../services/listes'
import { useAuth } from './AuthContext'
import useFileActions from '../hooks/useFileActions'
import { signalerErreur } from '../utils/signaler'

const ListesContext = createContext(null)
const VIDE = { collection: [], wantlist: [] }

export function ListesProvider({ children }) {
  const { utilisateur } = useAuth()
  const [donnees, setDonnees] = useState(VIDE)
  const [chargement, setChargement] = useState(false)
  const userId = utilisateur?.id
  const enFile = useFileActions()

  // Quand l'utilisateur change (connexion / déconnexion), on recharge ses listes.
  useEffect(() => {
    let annule = false // évite d'afficher les listes d'un ancien utilisateur
    async function charger() {
      setDonnees(VIDE) // jamais les listes de la personne précédente
      if (!userId) return setChargement(false)
      setChargement(true)
      try {
        const resultat = await enFile(() => listes.getListes(userId))
        if (!annule) setDonnees(resultat)
      } catch (e) {
        if (!annule) signalerErreur(e.message)
      } finally {
        if (!annule) setChargement(false)
      }
    }
    charger()
    return () => {
      annule = true
    }
  }, [userId, enFile])

  // Appelle un service, une action à la fois, puis enregistre le résultat.
  // En cas d'échec, rien ne change à l'écran et un message s'affiche.
  const idCourant = useRef(userId)
  useEffect(() => {
    idCourant.current = userId
  }, [userId])
  const executer = async (action) => {
    try {
      const resultat = await enFile(action)
      if (idCourant.current === userId) setDonnees(resultat)
    } catch (e) {
      signalerErreur(e.message)
    }
  }

  const valeur = {
    ...donnees,
    chargement,
    estDans: (liste, id) => donnees[liste].some((e) => e.id === id),
    noteDe: (id) => donnees.collection.find((e) => e.id === id)?.note ?? 0,
    ajouter: (liste, id) => executer(() => listes.ajouter(userId, liste, id)),
    retirer: (liste, id) => executer(() => listes.retirer(userId, liste, id)),
    noter: (id, note) => executer(() => listes.noter(userId, id, note)),
    deplacerVersCollection: (id) => executer(() => listes.deplacerVersCollection(userId, id)),
    // Après un import Discogs (fait par le serveur) : relire les listes
    recharger: () => executer(() => listes.getListes(userId)),
  }

  return <ListesContext.Provider value={valeur}>{children}</ListesContext.Provider>
}

// eslint-disable-next-line react/only-export-components
export function useListes() {
  return useContext(ListesContext)
}
