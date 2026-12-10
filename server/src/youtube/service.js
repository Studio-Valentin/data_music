// =============================================================
// youtube/service.js — Ce que Moodio demande à YouTube, avec économie.
//
// QUOTA gratuit : 100 recherches par jour pour tout le site (compteur remis à
// zéro à minuit, heure de Californie). Lire une playlist ou des vidéos coûte
// très peu (1 unité sur 10 000 par paquet de 50).
//
// RECHERCHE : seulement quand aucune vidéo n'est connue. La réponse est gardée
// dans catalogue_cache et sert à tous les membres. « Rien trouvé » est gardé
// aussi, moins longtemps, pour ne pas redemander sans cesse.
//
// CONSERVATION : les règles de YouTube limitent à 30 jours la conservation
// sans revérification. Les recherches trop anciennes sont effacées ; les
// vidéos des playlists importées sont revérifiées au bout de 25 jours.
// =============================================================
import { createHash } from 'node:crypto'
import { ErreurApi, introuvable, requeteInvalide } from '../erreurs.js'
import { choisirResultat, idPlaylist, versMorceau } from './convertir.js'
import { normaliser } from '../texte.js'

const JOUR = 24 * 3600 * 1000
export const DUREES = { trouvee: 29 * JOUR, introuvable: 7 * JOUR, verification: 25 * JOUR }
export const MORCEAUX_MAX = 1000 // par playlist importée (20 pages de 50)
export const TITRE_RETIRE = 'Vidéo retirée de YouTube'

const jourCalifornien = (date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(date)

export function creerYouTube({ base, client, reglages, maintenant = () => new Date() }) {
  // ---------- Compteurs de recherches ----------
  // Celui du site est enregistré (il survit à un redémarrage). Celui de chaque
  // membre reste en mémoire : on n'écrit pas qui a cherché quoi.
  let jourDesMembres = ''
  const parMembre = new Map()

  async function lireCache(cle) {
    const ligne = await base('catalogue_cache').where({ cle }).first()
    return ligne ? { donnees: JSON.parse(ligne.donnees), maj: ligne.maj_le } : null
  }
  const ecrireCache = (cle, donnees) =>
    base('catalogue_cache')
      .insert({ cle, donnees: JSON.stringify(donnees), maj_le: maintenant() })
      .onConflict('cle')
      .merge()

  // Une recherche à la fois : le compteur reste juste, et deux membres qui
  // demandent le même morceau ne coûtent qu'une recherche.
  let file = Promise.resolve()
  function aTonTour(action) {
    const suite = file.then(action, action)
    file = suite.catch(() => {})
    return suite
  }

  // → { videoId } (null si rien), ou { videoId: null, limite: true } si le
  //   quota du jour est épuisé.
  async function chercher(artiste, titre, membreId) {
    const cle = `youtube:${createHash('sha256').update(`${normaliser(artiste)}|${normaliser(titre)}`).digest('hex').slice(0, 40)}`
    const copie = await lireCache(cle)
    if (copie && maintenant() - copie.maj < (copie.donnees.videoId ? DUREES.trouvee : DUREES.introuvable)) return copie.donnees

    const jour = jourCalifornien(maintenant())
    if (jour !== jourDesMembres) {
      jourDesMembres = jour
      parMembre.clear()
    }
    const compteur = `youtube-quota:${jour}`
    const total = (await lireCache(compteur))?.donnees.total ?? 0
    const miennes = parMembre.get(membreId) ?? 0
    if (total >= reglages.parJour || miennes >= reglages.parMembre) return { videoId: null, limite: true }

    parMembre.set(membreId, miennes + 1)
    await ecrireCache(compteur, { total: total + 1 })
    let reponse
    try {
      reponse = await client.obtenir('/search', {
        part: 'snippet',
        type: 'video',
        videoEmbeddable: 'true', // lisible dans notre lecteur
        videoSyndicated: 'true', // et hors de youtube.com
        maxResults: '10',
        q: `${artiste} ${titre}`.trim().slice(0, 150),
      })
    } catch (e) {
      if (e.code === 'youtube.erreurs.quota') {
        await ecrireCache(compteur, { total: reglages.parJour })
        return { videoId: null, limite: true }
      }
      throw e
    }
    const resultat = { videoId: choisirResultat(reponse?.items, artiste, titre) }
    await ecrireCache(cle, resultat)
    return resultat
  }

  // ---------- Playlist publique ----------
  async function lirePlaylist(lien) {
    const id = idPlaylist(lien)
    if (!id) throw requeteInvalide('youtube.erreurs.lien')
    const absente = () => introuvable('youtube.erreurs.introuvable')
    const fiche = (await client.obtenir('/playlists', { part: 'snippet', id }))?.items?.[0]
    if (!fiche) throw absente() // privée, supprimée, ou « mix » automatique

    const morceaux = []
    const vus = new Set()
    let ignores = 0
    let page = ''
    do {
      const r = await client.obtenir('/playlistItems', { part: 'snippet', playlistId: id, maxResults: '50', pageToken: page })
      if (!r) throw absente()
      for (const { snippet: s } of r.items ?? []) {
        const videoId = s?.resourceId?.videoId
        // Une vidéo supprimée ou privée n'a plus de chaîne : on l'écarte.
        if (!videoId || !/^[\w-]{11}$/.test(videoId) || !s.videoOwnerChannelTitle || vus.has(videoId) || morceaux.length >= MORCEAUX_MAX) {
          ignores += 1
          continue
        }
        vus.add(videoId)
        morceaux.push(versMorceau(videoId, s.title, s.videoOwnerChannelTitle))
      }
      page = r.nextPageToken ?? ''
    } while (page && morceaux.length < MORCEAUX_MAX)
    if (!morceaux.length) throw new ErreurApi(400, 'youtube.erreurs.vide')

    // On note la date : ces vidéos seront revérifiées avant 30 jours.
    const date = maintenant()
    await base('youtube_videos')
      .insert(morceaux.map((m) => ({ video_id: m.videoId, verifie_le: date })))
      .onConflict('video_id')
      .merge()
    return { nom: String(fiche.snippet?.title ?? '').trim().slice(0, 60) || 'YouTube', morceaux, ignores }
  }

  // ---------- Revérification ----------
  async function verifierPaquet(ids) {
    const r = await client.obtenir('/videos', { part: 'snippet', id: ids.join(',') })
    if (!r) return
    const presentes = new Map((r.items ?? []).map((v) => [v.id, v.snippet]))
    for (const videoId of ids) {
      const s = presentes.get(videoId)
      const morceau_id = `yt:${videoId}`
      if (s) {
        // Titre mis à jour si la vidéo a été renommée
        const m = versMorceau(videoId, s.title, s.channelTitle)
        await base('playlist_morceaux').where({ morceau_id }).update({ titre: m.titre, artiste: m.artiste })
        await base('youtube_videos').where({ video_id: videoId }).update({ verifie_le: maintenant() })
      } else {
        // Vidéo disparue : on efface ce qui venait d'elle. Le morceau garde sa
        // place dans la playlist, avec un titre qui explique.
        await base('playlist_morceaux').where({ morceau_id }).update({ titre: TITRE_RETIRE, artiste: '' })
        await base('playlist_morceaux').where({ video_id: videoId }).update({ video_id: null })
        await base('youtube_videos').where({ video_id: videoId }).del()
      }
    }
  }

  async function rafraichir() {
    if (!client.actif) return
    const limite = new Date(maintenant() - DUREES.verification)
    for (let paquet = 0; paquet < 20; paquet++) {
      const ids = (await base('youtube_videos').where('verifie_le', '<', limite).orderBy('verifie_le').limit(50).select('video_id')).map((l) => l.video_id)
      if (!ids.length) return
      // Plus aucune playlist ne s'en sert ? Inutile de la redemander.
      const utilisees = new Set((await base('playlist_morceaux').whereIn('video_id', ids).select('video_id')).map((l) => l.video_id))
      const inutiles = ids.filter((id) => !utilisees.has(id))
      if (inutiles.length) await base('youtube_videos').whereIn('video_id', inutiles).del()
      if (utilisees.size) await verifierPaquet([...utilisees])
    }
  }

  // Efface les recherches et compteurs périmés.
  async function menage() {
    const effacer = (motif, duree) =>
      base('catalogue_cache')
        .where('cle', 'like', motif)
        .andWhere('maj_le', '<', new Date(maintenant() - duree))
        .del()
    await effacer('youtube:%', DUREES.trouvee)
    await effacer('youtube-quota:%', 2 * JOUR)
  }

  return { actif: client.actif, chercher: (...args) => aTonTour(() => chercher(...args)), lirePlaylist, rafraichir, menage }
}
