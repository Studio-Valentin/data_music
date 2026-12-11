// =============================================================
// EtatVide.jsx — Ce qu'on affiche quand une liste est vide (kit K10).
//
// Un état vide n'est pas un cul-de-sac : il dit ce qui manque et
// propose l'action qui le remplit (« Créer une playlist »…).
//
// Utilisation :
//   <EtatVide icone="playlist" titre="Aucune playlist" texte="Crée-en une ou importe la tienne.">
//     <Link className="btn btn--plein" to="/playlists/importer">Importer</Link>
//   </EtatVide>
// =============================================================
import Icone from './Icone'

export default function EtatVide({ icone = 'disque', titre, texte, children }) {
  return (
    <div className="etat-vide etat-vide--bloc">
      <span className="etat-vide__icone" aria-hidden="true">
        <Icone nom={icone} taille={26} />
      </span>
      <h2 className="etat-vide__titre">{titre}</h2>
      {texte && <p className="etat-vide__texte">{texte}</p>}
      {children && <div className="etat-vide__action">{children}</div>}
    </div>
  )
}
