// =============================================================
// Styleguide.jsx — Catalogue vivant du design system (adresse
// /styleguide, en développement seulement : voir App.jsx).
//
// Tout ce qui est affiché ici est LU dans les jetons CSS au moment de
// l'affichage (getComputedStyle) : si on change tokens.css, la page
// suit, et les contrastes sont recalculés. Passe ton appareil en
// thème sombre ou en « réduire les animations » pour voir les
// variantes.
//
// Les textes sont en français uniquement : c'est un outil interne,
// pas une page du site.
// =============================================================
import { useEffect, useState } from 'react'
import { contraste } from '../utils/contraste'
import { useConfirmation } from '../context/ConfirmationContext'
import Icone, { NOMS_ICONES } from '../components/Icone'
import EtatVide from '../components/EtatVide'
import Chargement from '../components/Chargement'
import '../styles/styleguide.css'

const COULEURS = [
  ['--fond', 'Fond de page'],
  ['--surface', 'Cartes, champs, menus'],
  ['--surface-2', 'Survol, sélection, squelette'],
  ['--trait', 'Séparateurs (décoratif)'],
  ['--trait-champ', "Bordure d'un champ (3:1)"],
  ['--texte', 'Texte, bouton principal'],
  ['--texte-doux', 'Texte secondaire'],
  ['--sur-texte', 'Texte sur un fond --texte', '--texte'],
  ['--accent', 'Signal : focus, en cours'],
  ['--accent-texte', 'Accent pour un texte'],
  ['--danger', 'Erreur, suppression'],
  ['--succes', 'Confirmation'],
]

const TYPO = [
  ['Affichage · Space Grotesk 40 / 500', 'guide__typo--affichage', 'Tes disques, tes playlists'],
  ['Titre 1 · Space Grotesk 28 / 500', 'guide__typo--titre-1', 'Mes playlists'],
  ['Titre 2 · Space Grotesk 20 / 500', 'guide__typo--titre-2', 'Récemment ajoutés'],
  ['Texte · Lato 15 / 400', 'guide__typo--texte', 'Cherche un disque, un artiste ou un membre.'],
  ['Texte fort · Lato 15 / 700', 'guide__typo--fort', 'Créer une playlist'],
  ['Petit · Lato 13 / 400', 'guide__typo--petit', 'Artiste A · 12 morceaux'],
  ['Chiffres · DM Mono 13', 'guide__typo--chiffres chiffres', '124 BPM · 5:48 · 1 h 52'],
  ['Étiquette · DM Mono 12 capitales', 'etiquette', 'Playlist · publique'],
]

const ESPACES = ['--esp-1', '--esp-2', '--esp-3', '--esp-4', '--esp-6', '--esp-8', '--esp-12', '--esp-16']
const RAYONS = [['--rayon-pastille', 'pastille'], ['--rayon-option', 'option'], ['--rayon-champ', 'champ'], ['--rayon-carte', 'carte'], ['--rayon-plein', 'bouton']]
const ELEVATIONS = [['--elevation-0', 'à plat'], ['--elevation-1', 'survol'], ['--elevation-2', 'menu, lecteur'], ['--elevation-3', 'fenêtre']]
const MOUVEMENT = [['--duree-rapide', 'Survol, pression'], ['--duree', 'Menus, toasts, interrupteurs'], ['--duree-lente', 'Feuilles, lecteur, cartes'], ['--courbe', 'Sortie douce, partout']]
const COUCHES = [['--couche-contenu', 'Pages, cartes'], ['--couche-collant', 'En-tête, barre d’onglets'], ['--couche-lecteur', 'Lecteur fixe'], ['--couche-menu', 'Suggestions, « Ajouter à »'], ['--couche-fenetre', 'Confirmation, feuille de filtres'], ['--couche-toast', 'Messages']]

// Lit la valeur actuelle d'un jeton CSS (elle change avec le thème).
function lireJeton(nom) {
  return getComputedStyle(document.documentElement).getPropertyValue(nom).trim()
}

// Les jetons dont la page affiche la valeur.
const NOMS = [...COULEURS, ...MOUVEMENT, ...COUCHES].map(([nom]) => nom)
const lireTout = () => Object.fromEntries(NOMS.map((nom) => [nom, lireJeton(nom)]))

// Relit les jetons quand le thème change (attribut data-theme de
// <html>) ou quand l'appareil change de réglage d'animations, pour que
// la page reste juste sans recharger.
function useJetons() {
  const [valeurs, setValeurs] = useState(lireTout)
  useEffect(() => {
    const relire = () => setValeurs(lireTout())
    const animations = window.matchMedia('(prefers-reduced-motion: reduce)')
    animations.addEventListener('change', relire)
    const observateur = new MutationObserver(relire)
    observateur.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => {
      animations.removeEventListener('change', relire)
      observateur.disconnect()
    }
  }, [])
  return valeurs
}

// Une section avec son titre ; `id` sert d'ancre et relie le titre
// à la section pour les lecteurs d'écran (aria-labelledby).
function Section({ id, titre, children }) {
  return (
    <section className="guide__section" aria-labelledby={`guide-${id}`}>
      <h2 id={`guide-${id}`}>{titre}</h2>
      {children}
    </section>
  )
}

export default function Styleguide() {
  const v = useJetons()
  const confirmer = useConfirmation()
  const [actif, setActif] = useState(true)
  const [onglet, setOnglet] = useState(0)
  const [reponse, setReponse] = useState(null)

  async function essayerConfirmation() {
    const ok = await confirmer({
      titre: 'Supprimer la playlist « Warm up du vendredi » ?',
      texte: 'Ses 24 morceaux seront retirés. Cette action est définitive.',
      action: 'Supprimer',
      danger: true,
    })
    setReponse(ok ? 'Confirmé' : 'Annulé')
  }

  return (
    <div className="guide">
      <header className="guide__entete">
        <p className="etiquette">Moodio · design system B3</p>
        <h1>Styleguide</h1>
        <p className="guide__intro">
          Jetons lus en direct dans <code>tokens.css</code>. Change le thème de ton appareil ou active « réduire les
          animations » pour voir les variantes. Vérification complète : <code>npm run contrastes</code>.
        </p>
      </header>

      <Section id="couleurs" titre="Couleurs">
        <ul className="guide__couleurs">
          {COULEURS.map(([nom, role, sur = '--fond']) => {
            // Contraste mesuré sur le fond où la couleur est vraiment posée.
            const ratio = v[nom] && v[sur] ? contraste(v[nom], v[sur]) : null
            return (
              <li key={nom} className="guide__couleur">
                <span className="guide__nuance" style={{ background: `var(${nom})` }} aria-hidden="true" />
                <code>{nom}</code>
                <span className="guide__role">{role}</span>
                <span className="chiffres guide__valeur">
                  {v[nom]}
                  {ratio && ` · ${ratio.toFixed(1)}:1 sur ${sur}`}
                </span>
              </li>
            )
          })}
        </ul>
      </Section>

      <Section id="typo" titre="Typographie">
        <div className="guide__typos">
          {TYPO.map(([legende, classe, exemple]) => (
            <div key={legende} className="guide__typo">
              <span className="guide__legende">{legende}</span>
              <span className={classe}>{exemple}</span>
            </div>
          ))}
        </div>
      </Section>

      <div className="guide__deux">
        <Section id="espacement" titre="Espacement">
          <div className="guide__rangee guide__rangee--bas">
            {ESPACES.map((nom) => (
              <span key={nom} className="guide__mesure">
                <span className="guide__carre" style={{ width: `var(${nom})`, height: `var(${nom})` }} />
                <code>{nom.replace('--esp-', '')}</code>
              </span>
            ))}
          </div>
        </Section>

        <Section id="rayons" titre="Rayons">
          <div className="guide__rangee">
            {RAYONS.map(([nom, usage]) => (
              <span key={nom} className="guide__mesure">
                <span className="guide__forme" style={{ borderRadius: `var(${nom})` }} />
                <span className="guide__legende">{usage}</span>
              </span>
            ))}
          </div>
        </Section>
      </div>

      <div className="guide__deux">
        <Section id="elevation" titre="Élévation">
          <div className="guide__rangee">
            {ELEVATIONS.map(([nom, usage], i) => (
              <span key={nom} className="guide__mesure">
                <span className="guide__forme guide__forme--large" style={{ boxShadow: `var(${nom})` }} />
                <span className="guide__legende">{i} · {usage}</span>
              </span>
            ))}
          </div>
        </Section>

        <Section id="mouvement" titre="Mouvement">
          <ul className="guide__liste">
            {MOUVEMENT.map(([nom, usage]) => (
              <li key={nom}>
                <code>{nom}</code> <span className="chiffres">{v[nom]}</span> <span className="guide__role">· {usage}</span>
              </li>
            ))}
          </ul>
          {/* Survole ou mets le focus sur la piste : le disque glisse avec --duree-lente et --courbe. */}
          <button type="button" className="guide__piste">
            <span className="guide__disque" aria-hidden="true" />
            Survole-moi
          </button>
        </Section>
      </div>

      <div className="guide__deux">
        <Section id="couches" titre="Couches">
          <ul className="guide__liste">
            {COUCHES.map(([nom, usage]) => (
              <li key={nom}>
                <span className="chiffres">{v[nom]}</span> <code>{nom}</code> <span className="guide__role">· {usage}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="focus" titre="Cibles et focus">
          <p className="guide__role">Navigue avec Tab : l'anneau de focus est en --accent, 2 px, décalé de 2 px.</p>
          <div className="guide__rangee">
            <span className="guide__mesure">
              <span className="guide__cible guide__cible--tactile" />
              <span className="guide__legende">44 · doigt</span>
            </span>
            <span className="guide__mesure">
              <span className="guide__cible" />
              <span className="guide__legende">32 · souris</span>
            </span>
            <button type="button" className="btn btn--plein">Bouton</button>
            <a href="#guide-couleurs">Un lien</a>
          </div>
        </Section>
      </div>

      <h2 className="guide__partie">Composants</h2>

      <Section id="boutons" titre="Boutons">
        <div className="guide__rangee">
          <button type="button" className="btn btn--plein">Créer une playlist</button>
          <button type="button" className="btn">Importer</button>
          <button type="button" className="btn btn--tertiaire">Effacer</button>
          <button type="button" className="btn btn--danger">Supprimer</button>
          <button type="button" className="btn btn--lien">Voir tout</button>
        </div>
        <div className="guide__rangee">
          <button type="button" className="btn btn--plein btn--petit">Petit</button>
          <button type="button" className="btn btn--plein">Normal</button>
          <button type="button" className="btn btn--plein btn--grand"><Icone nom="lecture" taille={18} /> Grand</button>
          <button type="button" className="btn" aria-pressed="true"><Icone nom="valider" taille={16} /> Collection</button>
          <button type="button" className="btn" aria-pressed="false"><Icone nom="ajouter" taille={16} /> Wantlist</button>
          <button type="button" className="btn btn--icone" aria-label="Partager"><Icone nom="partager" /></button>
          <button type="button" className="btn btn--icone btn--tertiaire" aria-label="Autres actions"><Icone nom="plus" /></button>
          <button type="button" className="btn btn--plein" disabled>Désactivé</button>
        </div>
      </Section>

      <div className="guide__deux">
        <Section id="champs" titre="Champs">
          <label className="champ">
            Nom de la playlist
            <input type="text" defaultValue="Warm up du vendredi" />
          </label>
          <label className="champ">
            Trier par
            <select defaultValue="recent"><option value="recent">Ajout récent</option><option value="bpm">BPM</option></select>
          </label>
          <label className="champ">
            Adresse e-mail
            <input type="email" defaultValue="adresse@" aria-invalid="true" aria-describedby="guide-erreur-email" />
            <small id="guide-erreur-email" className="guide__erreur">Adresse e-mail incomplète.</small>
          </label>
          <div className="recherche">
            <input className="recherche__champ" type="search" placeholder="Cherche un disque, un artiste, @membre" aria-label="Recherche" />
            <button type="button" className="recherche__bouton" aria-label="Lancer la recherche"><Icone nom="recherche" /></button>
          </div>
        </Section>

        <Section id="controles" titre="Cases, interrupteur, étoiles">
          <label className="case"><input type="checkbox" defaultChecked /> <span className="case__libelle">Électronique</span> <span className="case__nombre">128</span></label>
          <label className="case"><input type="checkbox" /> <span className="case__libelle">Jazz</span> <span className="case__nombre">17</span></label>
          <button type="button" role="switch" aria-checked={actif} className="interrupteur" onClick={() => setActif(!actif)}>
            <span className="interrupteur__piste"><span className="interrupteur__bouton" /></span>
            Smart playlist
          </button>
          <span className="etoiles" aria-label="Note : 4 sur 5">
            {[1, 2, 3, 4, 5].map((n) => (
              <span key={n} className="etoiles__etoile">
                <span aria-hidden="true" className={n <= 4 ? 'pleine' : ''}><Icone nom={n <= 4 ? 'etoilePleine' : 'etoile'} taille={22} /></span>
              </span>
            ))}
          </span>
        </Section>
      </div>

      <div className="guide__deux">
        <Section id="tags" titre="Badges et filtres actifs">
          <div className="guide__rangee">
            <span className="badge">12</span>
            <span className="badge badge--accent">Nouveau</span>
            <ul className="puces">
              <li><button type="button" className="puce">Électronique <Icone nom="fermer" taille={14} /></button></li>
              <li><button type="button" className="puce">110–126 BPM <Icone nom="fermer" taille={14} /></button></li>
            </ul>
          </div>
        </Section>

        <Section id="onglets" titre="Onglets">
          <div className="onglets" role="tablist" aria-label="Exemple d'onglets">
            {['Mes playlists', 'Suivies', 'À plusieurs'].map((nom, i) => (
              <button key={nom} type="button" role="tab" aria-selected={onglet === i} className="onglets__onglet" onClick={() => setOnglet(i)}>
                {nom}
              </button>
            ))}
          </div>
        </Section>
      </div>

      <div className="guide__deux">
        <Section id="messages" titre="Messages et confirmation">
          <p className="message message--succes">Playlist créée.</p>
          <p className="message message--erreur">Impossible d'enregistrer. Réessaie dans un instant.</p>
          <div className="guide__rangee">
            <button type="button" className="btn btn--danger" onClick={essayerConfirmation}>Ouvrir la confirmation</button>
            {reponse && <span className="guide__role" role="status">Réponse : {reponse}</span>}
          </div>
        </Section>

        <Section id="chargement" titre="Chargement">
          <div className="guide__squelettes" aria-hidden="true">
            <span className="squelette squelette--carre" />
            <span className="squelette squelette--texte" style={{ width: '80%' }} />
            <span className="squelette squelette--texte" style={{ width: '50%' }} />
          </div>
          <Chargement />
        </Section>
      </div>

      <Section id="vide" titre="État vide">
        <EtatVide icone="playlist" titre="Aucune playlist" texte="Crée-en une ou importe la tienne depuis rekordbox ou YouTube.">
          <button type="button" className="btn btn--plein"><Icone nom="ajouter" taille={16} /> Créer une playlist</button>
        </EtatVide>
      </Section>

      <Section id="icones" titre="Icônes">
        <ul className="guide__icones">
          {NOMS_ICONES.map((nom) => (
            <li key={nom} className="guide__icone">
              <Icone nom={nom} taille={24} />
              <code>{nom}</code>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  )
}
