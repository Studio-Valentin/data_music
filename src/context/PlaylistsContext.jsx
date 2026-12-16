// =============================================================
// PlaylistsContext.jsx — Partage MES playlists avec tout le site.
//
// Utilisé par : la page Playlists, la page d'une playlist, et le menu
// « + Ajouter à une playlist » des fiches disque.
// Chaque action appelle le service puis met à jour la liste, ce qui
// rafraîchit automatiquement tous les composants qui l'affichent.
// =============================================================
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import * as service from '../services/playlists'
import { useAuth } from './AuthContext'
import useFileActions from '../hooks/useFileActions'
import { signalerErreur } from '../utils/signaler'

const PlaylistsContext = createContext(null)

export function PlaylistsProvider({ children }) {
  const { utilisateur } = useAuth()
  const userId = utilisateur?.id
  const enFile = useFileActions()
  // "pour" = à qui sont ces playlists. Tant que ce n'est pas la personne
  // connectée, c'est qu'elles sont en cours de chargement.
  const [donnees, setDonnees] = useState({ pour: null, playlists: [] })
  const chargement = Boolean(userId) && donnees.pour !== userId
  const playlists = userId && !chargement ? donnees.playlists : []

  const idCourant = useRef(userId)
  useEffect(() => {
    idCourant.current = userId
  }, [userId])

  // Recharge la liste depuis le service (après chaque modification).
  async function recharger() {
    const liste = await service.getMesPlaylists(userId ?? '')
    if (idCourant.current === userId) setDonnees({ pour: userId, playlists: liste })
  }

  // Quand l'utilisateur change (connexion / déconnexion), on recharge.
  useEffect(() => {
    let annule = false
    if (!userId) return
    enFile(() => service.getMesPlaylists(userId))
      .then((liste) => !annule && setDonnees({ pour: userId, playlists: liste }))
      .catch((e) => {
        if (annule) return
        signalerErreur(e.message)
        setDonnees({ pour: userId, playlists: [] })
      })
    return () => {
      annule = true
    }
  }, [userId, enFile])

  // Enveloppe : exécute l'action (une à la fois), recharge la liste, renvoie le
  // résultat. Si l'action échoue, l'erreur est transmise à la page.
  const avecRechargement =
    (action) =>
    (...args) =>
      enFile(async () => {
        const resultat = await action(userId, ...args)
        // L'action a réussi : un échec du rechargement n'est pas un échec de l'action.
        await recharger().catch((e) => signalerErreur(e.message))
        return resultat
      })

  const valeur = {
    playlists,
    chargement,
    trouver: (id) => playlists.find((p) => p.id === id) ?? null,
    creer: avecRechargement(service.creerPlaylist),
    renommer: avecRechargement(service.renommerPlaylist),
    definirVisibilite: avecRechargement(service.definirVisibilite),
    definirSmart: avecRechargement(service.definirSmart),
    definirDescription: avecRechargement(service.definirDescription),
    supprimer: avecRechargement(service.supprimerPlaylist),
    ajouterMorceaux: avecRechargement(service.ajouterMorceaux),
    retirerMorceau: avecRechargement(service.retirerMorceau),
    modifierBpm: avecRechargement(service.modifierBpm),
    deplacerMorceau: avecRechargement(service.deplacerMorceau),
    ajouterCollaborateur: avecRechargement(service.ajouterCollaborateur),
    inviterCollaborateurs: avecRechargement(service.inviterCollaborateurs),
    retirerCollaborateur: avecRechargement(service.retirerCollaborateur),
    appliquerAnalyse: avecRechargement(service.appliquerAnalyse),
    // Invitations à collaborer : une invitation acceptée ajoute la playlist à
    // « Mes playlists » (d'où le rechargement)
    accepterInvitation: avecRechargement(service.accepterInvitation),
    refuserInvitation: avecRechargement(service.refuserInvitation),
  }

  return <PlaylistsContext.Provider value={valeur}>{children}</PlaylistsContext.Provider>
}

// eslint-disable-next-line react/only-export-components
export function usePlaylists() {
  return useContext(PlaylistsContext)
}
