// =============================================================
// melanger.js — Mélanger une liste (lecture aléatoire).
//
// Mélange de Fisher-Yates : on parcourt la liste depuis la fin, et on
// échange chaque élément avec un élément pris au hasard avant lui (ou
// lui-même). Chaque ordre possible a exactement la même chance.
// (Le classique « sort(() => Math.random() - 0.5) » est biaisé.)
// La liste d'origine n'est pas modifiée : on renvoie une copie.
// =============================================================
export function melanger(liste, hasard = Math.random) {
  const copie = [...liste]
  for (let i = copie.length - 1; i > 0; i--) {
    const j = Math.floor(hasard() * (i + 1))
    ;[copie[i], copie[j]] = [copie[j], copie[i]]
  }
  return copie
}
