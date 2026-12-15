// =============================================================
// BarreRecherche.jsx — Champ de recherche avec autocomplétion.
//
// Fonctionnement :
//  1. L'utilisateur tape → on attend 200 ms sans frappe ("debounce")
//     avant de demander des suggestions, pour ne pas surcharger l'API.
//  2. Les suggestions (artistes, labels, disques) s'affichent dans une
//     liste déroulante, ouverte avec une animation GSAP, avec la pochette du
//     disque, la photo de l'artiste ou le logo du label quand Discogs en a.
//     Texte commençant par « @ » : UNIQUEMENT des membres (@username),
//     pour les membres connectés (pas d'annuaire public).
//  3. Clavier : ↑ ↓ pour se déplacer, Entrée pour valider, Échap pour fermer.
//  4. Entrée sans suggestion choisie → page de résultats /?q=...
//  5. Dès qu'il y a du texte, une croix l'efface d'un clic (le focus reste
//     dans le champ, prêt pour une nouvelle saisie).
//
// Accessibilité : on suit le modèle "combobox" (rôles ARIA) pour que
// les lecteurs d'écran annoncent les suggestions.
// =============================================================
import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { gsap, useGSAP } from '../animations/gsapSetup'
import Vignette from './Vignette.jsx'
import { suggestions as chercherSuggestions } from '../services/catalogue'
import { chercherMembres } from '../services/social'
import { useAuth } from '../context/AuthContext'
import Icone from './Icone'

// Adresse de la fiche correspondant à chaque type de suggestion.
const CHEMINS = { disque: '/disque/', artiste: '/artiste/', label: '/label/', membre: '/u/' }

// Le visuel d'une suggestion : l'image (pochette, photo, logo) si on l'a et
// qu'elle se charge, sinon une vignette générée avec les initiales.
function Visuel({ suggestion: s }) {
  const [cassee, setCassee] = useState(false)
  const rond = s.type === 'artiste' || s.type === 'membre'
  const image = s.photo || s.image
  if (image && !cassee) return <img className={`vignette vignette--${rond ? 'rond' : 'carre'}`} src={image} alt="" onError={() => setCassee(true)} />
  return <Vignette id={s.id} texte={s.libelle} forme={rond ? 'rond' : 'carre'} />
}

export default function BarreRecherche() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const idListe = useId()
  const { estConnecte } = useAuth()

  const [texte, setTexte] = useState(params.get('q') ?? '')
  const [resultats, setResultats] = useState([])
  const [ouvert, setOuvert] = useState(false)
  const [actif, setActif] = useState(-1) // index de la suggestion surlignée
  const [enPanne, setEnPanne] = useState(false) // suggestions impossibles à charger
  const liste = useRef(null)
  const champ = useRef(null)

  // Si la recherche de l'URL change (ex. bouton Retour), on resynchronise le champ.
  // On compare avec la valeur précédente directement pendant l'affichage
  // (méthode recommandée par React plutôt qu'un useEffect).
  const qUrl = params.get('q') ?? ''
  const [qPrecedent, setQPrecedent] = useState(qUrl)
  if (qUrl !== qPrecedent) {
    setQPrecedent(qUrl)
    setTexte(qUrl)
  }

  // « @… » : on cherche un membre (le @ suffit à le dire, une lettre suffit ensuite)
  const modeMembre = texte.trim().startsWith('@')
  const assezLong = modeMembre ? texte.trim().length >= 2 && estConnecte : texte.trim().length >= 2 // pas de suggestions avant 2 caractères

  // Debounce : on relance un minuteur à chaque frappe.
  useEffect(() => {
    if (!assezLong) return
    let annule = false
    const minuteur = setTimeout(async () => {
      const versSuggestion = (m) => ({ type: 'membre', id: m.username, libelle: m.username, estPublic: m.estPublic, photo: m.photo })
      // Une panne n'est plus silencieuse : on le signale sous le champ.
      let r = []
      let panne = false
      try {
        r = modeMembre ? (await chercherMembres(texte.trim())).map(versSuggestion) : await chercherSuggestions(texte)
      } catch {
        panne = true
      }
      if (!annule) {
        setResultats(r)
        setEnPanne(panne)
        setActif(-1)
      }
    }, 200)
    return () => {
      annule = true
      clearTimeout(minuteur)
    }
  }, [texte, assezLong, modeMembre])

  const visible = ouvert && assezLong && resultats.length > 0

  // Animation d'ouverture de la liste (rejouée quand elle apparaît).
  useGSAP(
    () => {
      if (!visible) return
      gsap.from(liste.current, { opacity: 0, y: -8, duration: 0.25 })
      gsap.from(liste.current.children, { opacity: 0, x: -10, stagger: 0.03, duration: 0.25 })
    },
    { dependencies: [visible], revertOnUpdate: true },
  )

  function fermer() {
    setOuvert(false)
    setActif(-1)
  }

  function allerA(suggestion) {
    fermer()
    navigate(CHEMINS[suggestion.type] + suggestion.id)
  }

  // La croix : vide le champ et les suggestions, et garde le focus dedans.
  function effacer() {
    setTexte('')
    setResultats([])
    setEnPanne(false)
    fermer()
    champ.current?.focus()
  }

  function rechercher(evenement) {
    evenement.preventDefault() // pas de rechargement de page
    if (actif >= 0) return allerA(resultats[actif])
    fermer()
    const q = texte.trim()
    // « @nom » + Entrée : le profil de ce membre (le premier trouvé, sinon ce nom tel quel)
    if (modeMembre) {
      const nom = resultats[0]?.type === 'membre' ? resultats[0].id : q.slice(1).toLowerCase()
      if (nom) navigate('/u/' + nom)
      return
    }
    navigate(q ? `/?q=${encodeURIComponent(q)}` : '/')
  }

  function gererClavier(e) {
    if (!visible) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActif((i) => (i + 1) % resultats.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActif((i) => (i <= 0 ? resultats.length - 1 : i - 1))
    } else if (e.key === 'Escape') {
      fermer()
    }
  }

  return (
    <form role="search" className="recherche" onSubmit={rechercher}>
      <label htmlFor={`${idListe}-champ`} className="visuellement-cache">
        {t('recherche.label')}
      </label>
      <input
        ref={champ}
        id={`${idListe}-champ`}
        type="search"
        className="recherche__champ"
        placeholder={t(estConnecte ? 'recherche.placeholderMembre' : 'recherche.placeholder')}
        value={texte}
        autoComplete="off"
        role="combobox"
        aria-expanded={visible}
        aria-controls={idListe}
        aria-activedescendant={actif >= 0 ? `${idListe}-${actif}` : undefined}
        onChange={(e) => {
          setTexte(e.target.value)
          setOuvert(true)
        }}
        onFocus={() => setOuvert(true)}
        // Petit délai pour laisser le temps à un clic sur une suggestion d'être pris en compte
        onBlur={() => setTimeout(fermer, 150)}
        onKeyDown={gererClavier}
      />
      {texte && (
        <button
          type="button"
          className="recherche__effacer"
          aria-label={t('recherche.effacer')}
          title={t('recherche.effacer')}
          // Sans cela, le clic ferait d'abord perdre le focus au champ (et fermerait la liste)
          onPointerDown={(e) => e.preventDefault()}
          onClick={effacer}
        >
          <Icone nom="fermer" taille={18} />
        </button>
      )}
      <button type="submit" className="recherche__bouton" aria-label={t('recherche.bouton')}>
        {/* Loupe en SVG : plus nette et mieux dimensionnée qu'un caractère de texte */}
        <svg
          className="recherche__icone"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <line x1="16.5" y1="16.5" x2="21" y2="21" />
        </svg>
      </button>

      {ouvert && assezLong && enPanne && (
        <p className="recherche__suggestions recherche__panne" role="status">
          {t('recherche.suggestionsEnPanne')}
        </p>
      )}

      {visible && (
        <ul ref={liste} id={idListe} role="listbox" className="recherche__suggestions">
          {resultats.map((s, i) => (
            <li
              key={s.type + s.id}
              id={`${idListe}-${i}`}
              role="option"
              aria-selected={i === actif}
              className={`suggestion ${i === actif ? 'suggestion--active' : ''}`}
              // onMouseDown (et non onClick) : se déclenche avant le "blur" du champ
              onMouseDown={() => allerA(s)}
            >
              {/* Pochette et label : visuel carré. Artiste et membre : visuel rond. */}
              <Visuel suggestion={s} />
              <span className={`suggestion__textes ${s.type === 'membre' && !s.estPublic ? 'suggestion__textes--prive' : ''}`}>
                {s.type === 'membre' ? (
                  <>
                    {/* La mention « Privé » est du texte : les lecteurs d'écran l'annoncent */}
                    <span className="suggestion__sous-titre">
                      {t('recherche.types.membre')}
                      {!s.estPublic && (
                        <>
                          {` · ${t('social.prive')} `}
                          <Icone nom="prive" taille={12} />
                        </>
                      )}
                    </span>
                    <span className="suggestion__titre">@{s.libelle}</span>
                  </>
                ) : s.type === 'disque' ? (
                  <>
                    <span className="suggestion__titre">{s.libelle}</span>
                    <span className="suggestion__sous-titre">{s.artiste}</span>
                    <span className="suggestion__annee">{s.annee}</span>
                  </>
                ) : (
                  <>
                    {/* Pour un artiste ou un label : le type en petit, puis le nom en gras */}
                    <span className="suggestion__sous-titre">{t(`recherche.types.${s.type}`)}</span>
                    <span className="suggestion__titre">{s.libelle}</span>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </form>
  )
}
