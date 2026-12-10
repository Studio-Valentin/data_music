// =============================================================
// morceaux.js — Transformer une piste de disque en "morceau".
//
// Un MORCEAU est ce qu'on met dans une playlist et ce que joue le lecteur.
// On en garde une copie complète (titre, artiste, disque…) plutôt qu'un
// simple identifiant : plus tard, les morceaux importés de YouTube ou de
// rekordbox n'existeront pas forcément dans notre catalogue.
//
//   {
//     id: 'daft-punk-homework:B3',   ← identifiant unique (disque + position)
//     titre: 'Around The World',
//     artiste: 'Daft Punk',
//     disqueId: 'daft-punk-homework', disqueTitre: 'Homework',
//     position: 'B3', annee: 1997,
//     videoId: null                  ← fourni directement par un import YouTube
//   }
// =============================================================

export function morceauDepuisPiste(disque, piste) {
  return {
    id: `${disque.id}:${piste.position}`,
    titre: piste.title,
    artiste: disque.artists.map((a) => a.name).join(', '),
    disqueId: disque.id,
    disqueTitre: disque.title,
    position: piste.position,
    annee: disque.year,
    videoId: null,
  }
}

// Tous les morceaux d'un disque, dans l'ordre de la tracklist.
export function morceauxDuDisque(disque) {
  return disque.tracklist.map((piste) => morceauDepuisPiste(disque, piste))
}

// Un morceau pris dans le lecteur, débarrassé de ce qui ne concerne que la
// file ou sa playlist d'origine : prêt à être ajouté à une autre playlist.
export function morceauSeul(morceau) {
  // eslint-disable-next-line no-unused-vars
  const { cleFile, playlistId, ajouteLe, ajoutePar, ...reste } = morceau
  return reste
}
