// =============================================================
// analyse/service.js — « Analyser la playlist » : pour chaque morceau
// incomplet, retrouver son vinyle (Discogs) et son BPM / sa tonalité
// (GetSongBPM).
//
// Rien n'est modifié ici : l'analyse produit des PROPOSITIONS, que le membre
// accepte ou non (voir routes/analyse.js).
//
// Retrouver le vinyle :
//   1. recherche Discogs « artiste + titre de piste », vinyles seulement ;
//   2. les MAXIS et singles d'abord (12", 7", EP : le support des DJ), puis
//      les albums ; dans chaque disque (même « master »), les deux pressages
//      les plus anciens, en général l'original ;
//   3. on ouvre leur fiche pour vérifier que la piste y figure, et trouver sa
//      face (A1, B3…), jusqu'à trouver le titre exact. Au plus 6 disques
//      essayés par morceau (un pressage promo n'a parfois que des remixes).
//   Titre identique et même artiste : 'sur' (coché d'office). Titre proche
//   ou autre version : 'averifier' (à cocher soi-même).
//
// Discogs accepte environ 60 demandes par minute pour tout le site : une
// analyse en utilise au plus 40, et cède la place aux visiteurs.
// =============================================================
import { createHash } from 'node:crypto'
import { memeArtiste, memeTitre, normaliser, sansBruit, sansParentheses } from '../texte.js'
import { TITRE_RETIRE } from '../youtube/service.js'

export const ANALYSE_MAX = 300 // morceaux par analyse (on peut relancer pour la suite)
const DISQUES_ESSAYES = 6
const PRESSAGES_PAR_DISQUE = 2
// Supports « maxi » (Discogs les donne dans le champ format des résultats)
const MAXI = /^(12"|10"|7"|EP|Single|Maxi-Single|45 RPM)$/i
const FOND = { fond: true }
const JOUR = 24 * 3600 * 1000

const empreinte = (texte) => createHash('sha256').update(texte).digest('hex').slice(0, 40)
const nomsArtistes = (disque) => disque.artists.map((a) => a.name).join(', ')

export function creerAnalyse({ catalogue: cat, bpm }) {
  const discogsActif = () => cat.actif
  const bpmActif = () => Boolean(bpm?.actif)

  // 0 : maxi ou single ; 1 : album ; 2 : inconnu
  const rangSupport = (formats) => {
    const liste = Array.isArray(formats) ? formats : []
    if (liste.some((f) => MAXI.test(String(f).trim()))) return 0
    return liste.some((f) => /^(LP|Album|2xLP)$/i.test(String(f).trim())) ? 1 : 2
  }

  // Les pressages les plus probables, dans l'ordre où on les essaie : les
  // maxis d'abord, puis dans l'ordre de pertinence de Discogs ; pour chaque
  // disque, ses pressages les plus anciens.
  function candidats(resultats) {
    const disques = new Map() // master (ou pressage seul) → { rang, ordre, pressages }
    resultats.forEach((r, ordre) => {
      if (!r?.id) return
      const cle = r.master_id ? `m${r.master_id}` : `r${r.id}`
      if (!disques.has(cle)) disques.set(cle, { rang: rangSupport(r.format), ordre, pressages: [] })
      disques.get(cle).pressages.push({ id: String(r.id), annee: Number.parseInt(r.year, 10) || 9999, ordre })
    })
    return [...disques.values()]
      .sort((a, b) => a.rang - b.rang || a.ordre - b.ordre)
      .flatMap((d) => d.pressages.sort((a, b) => a.annee - b.annee || a.ordre - b.ordre).slice(0, PRESSAGES_PAR_DISQUE).map((p) => p.id))
      .slice(0, DISQUES_ESSAYES)
  }

  async function chercherVinyle(artiste, titre) {
    const r = await cat.client.obtenir(
      '/database/search',
      { type: 'release', format: 'Vinyl', artist: artiste, track: normaliser(sansParentheses(sansBruit(titre))) || titre, per_page: 25 },
      FOND,
    )
    let trouve = null
    for (const id of candidats(r?.results ?? [])) {
      const disque = await cat.disque(id, FOND)
      if (!disque || !disque.artists.some((a) => memeArtiste(artiste, a.name))) continue
      for (const piste of disque.tracklist) {
        const niveau = memeTitre(titre, piste.title)
        if (!niveau || (trouve && trouve.niveau === 'sur')) continue
        if (!trouve || niveau === 'sur') {
          trouve = {
            disqueId: disque.id,
            disqueTitre: disque.title,
            artistes: nomsArtistes(disque),
            annee: disque.year,
            position: piste.position,
            pisteTitre: piste.title,
            niveau,
            thumb: disque.thumb,
            label: disque.labels[0]?.name ?? null,
            genre: disque.genres[0] ?? null,
          }
        }
      }
      if (trouve?.niveau === 'sur') break
    }
    return trouve
  }

  // Mémoire partagée : un morceau déjà cherché ne l'est plus pendant 7 jours.
  async function vinylePour(m) {
    // L'artiste principal, tel qu'écrit (« Massive Attack feat. X » → « Massive Attack »)
    const artiste = String(m.artiste ?? '').split(/,|&|\s(?:feat\.?|ft\.?|featuring)\s/i)[0].trim()
    if (!artiste || !normaliser(m.titre)) return null
    const cle = `vinyle:v2:${empreinte(`${normaliser(artiste)}|${normaliser(m.titre)}`)}`
    const r = await cat.avecCache(cle, 7 * JOUR, async () => ({ trouve: await chercherVinyle(artiste, m.titre) }))
    return r?.trouve ?? null
  }

  // Les morceaux à analyser : sans vinyle, ou sans BPM / tonalité.
  function aCompleter(m) {
    if (m.titre === TITRE_RETIRE) return { vinyle: false, bpm: false }
    return { vinyle: discogsActif() && !m.disqueId, bpm: bpmActif() && (m.bpm === null || m.tonalite === null) }
  }

  // Remplit "etat" au fur et à mesure (le site le lit pendant l'analyse).
  async function analyser(morceaux, etat) {
    const liste = morceaux.map((m) => ({ m, besoin: aCompleter(m) })).filter((x) => x.besoin.vinyle || x.besoin.bpm)
    Object.assign(etat, { total: Math.min(liste.length, ANALYSE_MAX), restants: Math.max(0, liste.length - ANALYSE_MAX), complets: morceaux.length - liste.length })
    let discogsEnPanne = false
    let bpmEnPanne = false
    for (const { m, besoin } of liste.slice(0, ANALYSE_MAX)) {
      let vinyle = null
      if (besoin.vinyle && !discogsEnPanne) {
        try {
          vinyle = await vinylePour(m)
        } catch {
          discogsEnPanne = true // Discogs indisponible : on continue avec le BPM seul
          etat.avertissements.push('discogs')
        }
      }
      let infos = null
      if (besoin.bpm && !bpmEnPanne) {
        try {
          // Un vinyle sûr donne un nom plus propre pour la recherche
          const sur = vinyle?.niveau === 'sur'
          infos = await bpm.pour(sur ? vinyle.artistes : m.artiste, sur ? vinyle.pisteTitre : m.titre)
        } catch (e) {
          bpmEnPanne = true
          etat.avertissements.push(e.code === 'analyse.erreurs.bpmLimite' ? 'bpmLimite' : 'bpm')
        }
      }
      // Seulement ce qui manque : on ne remplace jamais un BPM ou une tonalité connus
      const nouveau = infos && { bpm: m.bpm === null ? infos.bpm : null, tonalite: m.tonalite === null ? infos.tonalite : null }
      const bpmUtile = nouveau && (nouveau.bpm !== null || nouveau.tonalite !== null) ? nouveau : null
      if (vinyle || bpmUtile) etat.propositions.push({ morceauId: m.id, titre: m.titre, artiste: m.artiste, vinyle, bpm: bpmUtile })
      etat.fait += 1
    }
  }

  return { actif: () => discogsActif() || bpmActif(), analyser }
}
