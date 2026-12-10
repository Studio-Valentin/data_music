// =============================================================
// youtube.js — YouTube, par notre serveur (la clé reste ici).
//
//   GET  /youtube/etat                       → { youtube: true | false }
//   GET  /youtube/recherche?artiste=&titre=  → { videoId } (membres)
//   POST /youtube/playlist { lien }          → { nom, morceaux, ignores } (membres)
//
// La playlist n'est pas créée ici : le site affiche un aperçu, puis la crée
// comme une autre (POST /playlists, origine 'youtube').
// =============================================================
import { ErreurApi, requeteInvalide } from '../erreurs.js'

const champ = (valeur, { vide = false } = {}) => {
  const texte = String(valeur ?? '').trim().replace(/\s+/g, ' ')
  if (texte.length > 300 || (!vide && !texte)) throw requeteInvalide()
  return texte
}

export default async function youtube(app, { youtube: yt, securite }) {
  const verifierActif = () => {
    if (!yt.actif) throw new ErreurApi(503, 'youtube.erreurs.indisponible')
  }

  app.get('/youtube/etat', async () => ({ youtube: yt.actif }))

  app.get('/youtube/recherche', { preHandler: securite.exigerMembre }, async (requete) => {
    verifierActif()
    return yt.chercher(champ(requete.query.artiste, { vide: true }), champ(requete.query.titre), requete.utilisateur.id)
  })

  // Quelques imports par heure suffisent largement
  app.post('/youtube/playlist', { preHandler: securite.exigerMembre, config: { rateLimit: { max: 20, timeWindow: '1 hour' } } }, async (requete) => {
    verifierActif()
    return yt.lirePlaylist(requete.body?.lien)
  })
}
