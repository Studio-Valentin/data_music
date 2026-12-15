// =============================================================
// pochettes.js — Résumés de disques (dont la pochette), gardés en mémoire.
//
// Les couvertures de playlists et la file du lecteur montrent les pochettes
// de beaucoup de disques : chaque fiche n'est demandée au serveur qu'une
// fois par visite, puis partagée par tous ceux qui en ont besoin.
// Une erreur n'est pas gardée : la demande sera refaite la fois suivante.
// =============================================================
import { getDisques } from '../services/catalogue'

const memoire = new Map() // id → Promise<disque | null>

// Les résumés des disques demandés, dans le même ordre (null si inconnu).
export function resumesDisques(ids) {
  const manquants = [...new Set(ids)].filter((id) => !memoire.has(id))
  if (manquants.length) {
    const lot = getDisques(manquants)
    for (const id of manquants) {
      const promesse = lot
        .then((disques) => disques.find((d) => d.id === id) ?? null)
        .catch(() => {
          memoire.delete(id)
          return null
        })
      memoire.set(id, promesse)
    }
  }
  return Promise.all(ids.map((id) => memoire.get(id)))
}
