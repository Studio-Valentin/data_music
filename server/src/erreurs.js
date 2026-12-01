// =============================================================
// erreurs.js — Les erreurs prévues, envoyées au site.
//
// "code" est une clé de traduction (ex. 'auth.erreurs.identifiants') :
// le site l'affiche dans la langue choisie. Une erreur IMPRÉVUE ne renvoie
// jamais son détail : il pourrait aider un attaquant (voir app.js).
// =============================================================
export class ErreurApi extends Error {
  constructor(statut, code) {
    super(code)
    this.statut = statut
    this.code = code
  }
}

export const requeteInvalide = (code = 'erreurs.requete') => new ErreurApi(400, code)
export const nonConnecte = () => new ErreurApi(401, 'erreurs.session')
export const introuvable = (code = 'erreurs.introuvable') => new ErreurApi(404, code)
