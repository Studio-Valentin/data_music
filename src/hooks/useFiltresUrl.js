// =============================================================
// useFiltresUrl.js — Garde les filtres dans l'adresse de la page.
//
// Exemple : /?q=daft&style=House&style=Acid+House&anneeMin=1995
// (un critère peut apparaître plusieurs fois : les choix s'additionnent)
// Avantages :
//   - on peut copier / partager le lien avec les filtres appliqués
//     (ex. une playlist « sur mesure » : /playlist/…?style=House) ;
//   - le bouton "Retour" du navigateur revient aux filtres précédents.
// =============================================================
import { useSearchParams } from 'react-router-dom'
import { CRITERES } from '../utils/filtres'

const SIMPLES = ['q', 'tri', 'anneeMin', 'anneeMax'] // une seule valeur

export default function useFiltresUrl() {
  const [params, setParams] = useSearchParams()

  // Transforme l'URL en objet : { q: 'daft', style: ['House', 'Acid House'], … }
  const filtres = {
    ...Object.fromEntries(SIMPLES.map((c) => [c, params.get(c) ?? ''])),
    ...Object.fromEntries(CRITERES.map((c) => [c, params.getAll(c)])),
  }

  // Modifie une ou plusieurs valeurs. Une valeur vide (ou un tableau vide)
  // retire le paramètre de l'URL ; un tableau donne un paramètre répété.
  function modifier(changements) {
    const suivants = new URLSearchParams(params)
    for (const [cle, valeur] of Object.entries(changements)) {
      suivants.delete(cle)
      const valeurs = Array.isArray(valeur) ? valeur : [valeur]
      for (const v of valeurs) if (v !== '' && v !== null && v !== undefined) suivants.append(cle, v)
    }
    setParams(suivants, { replace: true })
  }

  // Efface tous les filtres mais garde la recherche et le tri.
  // "changements" permet de modifier d'autres valeurs dans la même opération.
  function reinitialiser(changements = {}) {
    const garde = new URLSearchParams()
    for (const c of ['q', 'tri']) if (filtres[c]) garde.set(c, filtres[c])
    for (const [cle, valeur] of Object.entries(changements)) {
      if (valeur) garde.set(cle, valeur)
      else garde.delete(cle)
    }
    setParams(garde, { replace: true })
  }

  return { filtres, modifier, reinitialiser }
}
