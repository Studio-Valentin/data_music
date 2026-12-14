// =============================================================
// Retour.jsx — Le bouton « Avis » et sa fenêtre : les MEMBRES peuvent écrire
// à l'auteur du site depuis n'importe quelle page (rien n'est affiché aux
// visiteurs).
//
// Trois choses :
//   1. un bouton flottant, en bas à droite de l'écran (icône seule sur
//      mobile, avec le mot « Avis » sur ordinateur) ;
//   2. une fenêtre : un <dialog> natif ouvert avec showModal(). Le
//      navigateur gère le fond assombri, la touche Échap et le focus ;
//   3. un REPÈRE épinglé, facultatif : « Épingler un endroit de la page »
//      ferme la fenêtre et couvre la page d'un calque ; on touche l'endroit
//      voulu, la fenêtre se rouvre avec le repère noté.
//
// Le repère garde : sa position (en % de la largeur de la page et en pixels
// depuis le haut) et une description de l'élément touché (balise, classes,
// début du texte), pour retrouver l'endroit même si l'écran n'a pas la même
// taille. Un petit repère s'affiche sur la page tant que l'avis est en cours.
//
// La fenêtre s'ouvre aussi quand un autre composant envoie l'événement
// OUVRIR_AVIS (lien « Donner mon avis » du pied de page).
//
// Ce qui part avec le message : le type, la page où l'on est (son chemin,
// sans paramètres), la taille de la fenêtre, la langue, le repère. Le texte
// de la fenêtre l'annonce.
// =============================================================
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { envoyerRetour } from '../services/retours'
import { OUVRIR_AVIS } from '../utils/navigation'
import Icone from './Icone.jsx'

const TYPES = ['idee', 'probleme', 'autre']
const MAX = 2000 // même limite que le serveur
const EXCLUS = '.retour__calque, .retour__bouton, .retour__repere, dialog.retour'

const coupe = (texte, n) => Array.from(texte).slice(0, n).join('')

// « button.btn.btn--plein « Créer un compte » » : de quoi retrouver l'élément.
// `libelle` est ce que le membre lit dans la fenêtre : son texte, sinon la balise.
function decrire(element) {
  const balise = element.tagName.toLowerCase()
  const classes = [...element.classList].slice(0, 2).map((c) => '.' + c).join('')
  const id = element.id ? '#' + element.id : ''
  const texte = coupe((element.getAttribute('aria-label') || element.alt || element.innerText || '').replace(/\s+/g, ' ').trim(), 60).trim()
  return {
    cible: coupe(`${balise}${id}${classes}${texte ? ` « ${texte} »` : ''}`, 160),
    libelle: texte || `<${balise}>`,
  }
}

export default function Retour() {
  const { t, i18n } = useTranslation()
  const { utilisateur } = useAuth()
  const { pathname } = useLocation()
  const dialogue = useRef(null)
  const enEpinglage = useRef(false) // la fenêtre se ferme pour épingler : on garde alors le brouillon
  const identifiant = useId()

  const [type, setType] = useState('idee')
  const [message, setMessage] = useState('')
  const [repere, setRepere] = useState(null) // { x, y, cible, libelle, px }
  const [epingler, setEpingler] = useState(false)
  const [etat, setEtat] = useState('saisie') // 'saisie' | 'envoi' | 'envoye'
  const [erreur, setErreur] = useState(null) // clé de traduction

  const ouvrir = useCallback(() => {
    if (!dialogue.current || dialogue.current.open) return
    dialogue.current.showModal()
    // Curseur dans le message, sauf au doigt : le clavier du téléphone
    // couvrirait la moitié de la fenêtre dès l'ouverture.
    if (!window.matchMedia('(pointer: coarse)').matches) dialogue.current.querySelector('textarea')?.focus()
  }, [])
  const fermer = () => dialogue.current?.close()

  useEffect(() => {
    window.addEventListener(OUVRIR_AVIS, ouvrir)
    return () => window.removeEventListener(OUVRIR_AVIS, ouvrir)
  }, [ouvrir])

  // À la fermeture : le repère disparaît de la page, un avis envoyé est
  // effacé ; un brouillon abandonné est gardé (on ne perd pas ce qu'on a écrit).
  function aLaFermeture() {
    if (enEpinglage.current) return
    setErreur(null)
    setRepere(null)
    if (etat === 'envoye') {
      setEtat('saisie')
      setMessage('')
    }
  }

  // ---------- Épingler un endroit ----------
  function commencerEpinglage() {
    enEpinglage.current = true
    setEpingler(true)
    fermer()
  }
  const finirEpinglage = useCallback(() => {
    enEpinglage.current = false
    setEpingler(false)
    ouvrir()
  }, [ouvrir])

  function poser(e) {
    // Le calque est au-dessus de tout : on cherche l'élément DESSOUS.
    const cible = document.elementsFromPoint(e.clientX, e.clientY).find((el) => !el.closest(EXCLUS) && el !== document.documentElement)
    const { cible: description, libelle } = cible ? decrire(cible) : { cible: null, libelle: null }
    const largeur = document.documentElement.clientWidth || 1
    setRepere({
      x: Math.round(Math.min(100, Math.max(0, (e.pageX / largeur) * 100)) * 10) / 10,
      y: Math.round(e.pageY),
      cible: description,
      libelle,
      px: e.pageX,
    })
    finirEpinglage()
  }

  // Échap annule l'épinglage (le calque n'est pas un <dialog> : c'est à nous de le gérer)
  useEffect(() => {
    if (!epingler) return
    // « keyup » et non « keydown » : à l'appui, le navigateur appliquerait aussi
    // son propre Échap à la fenêtre qu'on vient de rouvrir, et la refermerait.
    const surTouche = (e) => e.key === 'Escape' && finirEpinglage()
    window.addEventListener('keyup', surTouche)
    return () => window.removeEventListener('keyup', surTouche)
  }, [epingler, finirEpinglage])

  async function envoyer(e) {
    e.preventDefault()
    if (etat === 'envoi') return
    if (!message.trim()) return setErreur('retour.erreurs.messageVide')
    setErreur(null)
    setEtat('envoi')
    try {
      await envoyerRetour({
        type,
        message,
        page: pathname,
        ecran: `${window.innerWidth}x${window.innerHeight}`,
        langue: i18n.language?.startsWith('en') ? 'en' : 'fr',
        ...(repere ? { repere: { x: repere.x, y: repere.y, cible: repere.cible } } : {}),
      })
      setRepere(null)
      setEtat('envoye')
    } catch (echec) {
      setErreur(echec.message)
      setEtat('saisie')
    }
  }

  // Réservé aux membres (le serveur le refuse aussi aux autres)
  if (!utilisateur) return null

  const idMessage = `${identifiant}-message`
  const idErreur = `${identifiant}-erreur`

  return (
    <>
      <button type="button" className="retour__bouton" onClick={ouvrir} aria-haspopup="dialog" aria-label={t('retour.boutonLong')}>
        <Icone nom="avis" taille={20} />
        <span className="retour__bouton-texte">{t('retour.bouton')}</span>
      </button>

      <dialog
        ref={dialogue}
        className="retour"
        aria-labelledby={`${identifiant}-titre`}
        onClose={aLaFermeture}
        // Clic sur le fond assombri (hors de la boîte) = fermer
        onClick={(e) => {
          if (e.target === dialogue.current) fermer()
        }}
      >
        <div className="retour__boite">
          <div className="retour__entete">
            <h2 id={`${identifiant}-titre`} className="retour__titre">{t('retour.titre')}</h2>
            <button type="button" className="btn btn--icone btn--tertiaire" onClick={fermer} aria-label={t('commun.fermer')}>
              <Icone nom="fermer" taille={18} />
            </button>
          </div>

          {etat === 'envoye' ? (
            <div className="retour__merci" role="status">
              <p className="retour__merci-titre">{t('retour.merci')}</p>
              <p className="retour__texte">{t('retour.merciTexte')}</p>
              <div className="retour__actions">
                <button type="button" className="btn" onClick={() => setEtat('saisie')}>{t('retour.autre')}</button>
                <button type="button" className="btn btn--plein" onClick={fermer} autoFocus>{t('commun.fermer')}</button>
              </div>
            </div>
          ) : (
            <form className="retour__formulaire" onSubmit={envoyer} noValidate>
              <p className="retour__texte">{t('retour.intro')}</p>

              <fieldset className="retour__types">
                <legend className="visuellement-cache">{t('retour.type')}</legend>
                <div className="segment segment--compact">
                  {TYPES.map((choix) => (
                    <label key={choix} className="segment__option">
                      <input type="radio" name={`${identifiant}-type`} value={choix} className="visuellement-cache" checked={type === choix} onChange={() => setType(choix)} />
                      {t(`retour.types.${choix}`)}
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="champ">
                <label htmlFor={idMessage}>{t('retour.message')}</label>
                <textarea
                  id={idMessage}
                  rows={5}
                  maxLength={MAX}
                  value={message}
                  onChange={(e) => { setMessage(e.target.value); setErreur(null) }}
                  placeholder={t(`retour.exemples.${type}`)}
                  aria-invalid={erreur?.startsWith('retour.erreurs.message') ? 'true' : undefined}
                  aria-describedby={erreur ? idErreur : undefined}
                />
              </div>

              {/* Repère épinglé (facultatif) */}
              <div className="retour__repere-choix">
                {repere ? (
                  <>
                    <p className="retour__repere-etat">
                      <Icone nom="repere" taille={18} />
                      <span>{t('retour.epingle.pose', { cible: repere.libelle ?? t('retour.epingle.page') })}</span>
                    </p>
                    <div className="retour__repere-actions">
                      <button type="button" className="btn btn--petit" onClick={commencerEpinglage}>{t('retour.epingle.deplacer')}</button>
                      <button type="button" className="btn btn--petit btn--tertiaire" onClick={() => setRepere(null)}>{t('retour.epingle.retirer')}</button>
                    </div>
                  </>
                ) : (
                  <>
                    <button type="button" className="btn btn--petit" onClick={commencerEpinglage}>
                      <Icone nom="repere" taille={16} />
                      {t('retour.epingle.bouton')}
                    </button>
                    <small className="retour__repere-aide">{t('retour.epingle.aide')}</small>
                  </>
                )}
              </div>

              <p className="note-bas retour__joint">{t('retour.joint', { page: pathname })}</p>

              {/* Zone d'alerte toujours présente : un lecteur d'écran annonce l'erreur quand elle apparaît */}
              <div id={idErreur} role="alert">
                {erreur && <p className="message message--erreur">{t(erreur, { defaultValue: t('auth.erreurs.inconnue') })}</p>}
              </div>

              <div className="retour__actions">
                <button type="button" className="btn" onClick={fermer}>{t('commun.annuler')}</button>
                <button type="submit" className="btn btn--plein" disabled={etat === 'envoi'}>
                  {etat === 'envoi' ? t('retour.envoi') : t('retour.envoyer')}
                </button>
              </div>
            </form>
          )}
        </div>
      </dialog>

      {/* Mode « épingler » : un calque sur toute la page ; le toucher pose le repère */}
      {epingler && (
        <div className="retour__calque" onClick={poser} role="presentation">
          <div className="retour__consigne" role="status" onClick={(e) => e.stopPropagation()}>
            <span>{t('retour.epingle.consigne')}</span>
            <button type="button" className="btn btn--petit" onClick={finirEpinglage} autoFocus>{t('commun.annuler')}</button>
          </div>
        </div>
      )}

      {/* Le repère posé, dessiné sur la page (coordonnées du document, hors de la fenêtre) */}
      {repere &&
        createPortal(
          <span className="retour__repere" style={{ left: repere.px, top: repere.y }} aria-hidden="true">
            <Icone nom="repere" taille={32} />
          </span>,
          document.body,
        )}
    </>
  )
}
