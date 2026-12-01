// =============================================================
// PlaylistsContext.jsx — Partage MES playlists avec tout le site.
//
// Utilisé par : la page Playlists, la page d'une playlist, et le menu
// « + Ajouter à une playlist » des fiches disque.
// Chaque action appelle le service puis met à jour la liste, ce qui
// rafraîchit automatiquement tous les composants qui l'affichent.
// =============================================================
import { createContext, useContext, useEffect, useState } from 'react'
import * as service from '../services/playlists'
import { useAuth } from './AuthContext'

const PlaylistsContext = createContext(null)

export function PlaylistsProvider({ children }) {
  const { utilisateur } = useAuth()
  const userId = utilisateur?.id
  const [playlists, setPlaylists] = useState([])
  const [chargement, setChargement] = useState(true)

  // Recharge la liste depuis le service (après chaque modification).
  async function recharger() {
    if (!userId) return setPlaylists([])
    setPlaylists(await service.getMesPlaylists(userId))
  }

  // Quand l'utilisateur change (connexion / déconnexion), on recharge.
  useEffect(() => {
    let annule = false
    service.getMesPlaylists(userId ?? '').then((liste) => {
      if (annule) return
      setPlaylists(userId ? liste : [])
      setChargement(false)
    })
    return () => {
      annule = true
    }
  }, [userId])

  // Enveloppe : exécute l'action, recharge la liste, renvoie le résultat.
  const avecRechargement =
    (action) =>
    async (...args) => {
      const resultat = await action(userId, ...args)
      await recharger()
      return resultat
    }

  const valeur = {
    playlists,
    chargement,
    trouver: (id) => playlists.find((p) => p.id === id) ?? null,
    creer: avecRechargement(service.creerPlaylist),
    renommer: avecRechargement(service.renommerPlaylist),
    definirVisibilite: avecRechargement(service.definirVisibilite),
    supprimer: avecRechargement(service.supprimerPlaylist),
    ajouterMorceaux: avecRechargement(service.ajouterMorceaux),
    retirerMorceau: avecRechargement(service.retirerMorceau),
    deplacerMorceau: avecRechargement(service.deplacerMorceau),
  }

  return <PlaylistsContext.Provider value={valeur}>{children}</PlaylistsContext.Provider>
}

// eslint-disable-next-line react/only-export-components
export function usePlaylists() {
  return useContext(PlaylistsContext)
}
