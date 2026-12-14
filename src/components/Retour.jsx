// =============================================================
// Retour.jsx — Le bouton « Avis » et sa fenêtre : tout le monde (visiteur
// ou membre) peut écrire à l'auteur du site depuis n'importe quelle page.
//
// Deux choses sont affichées :
//   1. un bouton flottant, en bas à droite de l'écran (icône seule sur
//      mobile, avec le mot « Avis » sur ordinateur) ;
//   2. une fenêtre : un <dialog> natif ouvert avec showModal(). Le
//      navigateur gère le fond assombri, la touche Échap et le focus
//      (il reste dans la fenêtre, puis revient sur le bouton).
//
// La fenêtre s'ouvre aussi quand un autre composant envoie l'événement
// OUVRIR_AVIS (lien « Donner mon avis » du pied de page).
//
// Ce qui part avec le message : le type, la page où l'on est (son chemin,
// sans paramètres), la taille de la fenêtre et la langue. Le texte de la
// fenêtre l'annonce. Un visiteur peut laisser son e-mail (facultatif) ;
// un membre est reconnu par son compte.
//
// Le champ « site » est un piège à robots : invisible pour les personnes
// (hors écran, hors parcours du clavier), mais un robot le remplit. Le
// serveur ne garde alors rien.
// =============================================================
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { envoyerRetour } from '../services/retours'
import { OUVRIR_AVIS } from '../utils/navigation'
import Icone from './Icone.jsx'

const TYPES = ['idee', 'probleme', 'autre']
const MAX = 2000 // même limite que le serveur

export default function Retour() {
  const { t, i18n } = useTranslation()
  const { utilisateur } = useAuth()
  const { pathname } = useLocation()
  const dialogue = useRef(null)
  const identifiant = useId()

  const [type, setType] = useState('idee')
  const [message, setMessage] = useState('')
  const [contact, setContact] = useState('')
  const [piege, setPiege] = useState('')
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

  // À la fermeture, on repart d'une fenêtre neuve si l'avis est parti ;
  // un brouillon abandonné est gardé (on ne perd pas ce qu'on a écrit).
  function aLaFermeture() {
    setErreur(null)
    if (etat === 'envoye') {
      setEtat('saisie')
      setMessage('')
      setContact('')
    }
  }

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
        ...(!utilisateur && contact.trim() ? { contact: contact.trim() } : {}),
        site: piege,
      })
      setEtat('envoye')
    } catch (echec) {
      setErreur(echec.message)
      setEtat('saisie')
    }
  }

  const idMessage = `${identifiant}-message`
  const idErreur = `${identifiant}-erreur`
  const idContact = `${identifiant}-contact`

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

              {!utilisateur && (
                <div className="champ">
                  <label htmlFor={idContact}>{t('retour.contact')}</label>
                  <input id={idContact} type="email" autoComplete="email" value={contact} onChange={(e) => setContact(e.target.value)} aria-describedby={`${idContact}-aide`} />
                  <small id={`${idContact}-aide`}>{t('retour.contactAide')}</small>
                </div>
              )}

              {/* Piège à robots : hors écran, hors parcours du clavier, ignoré des lecteurs d'écran */}
              <div className="retour__piege" aria-hidden="true">
                <input type="text" name="site" tabIndex={-1} autoComplete="off" value={piege} onChange={(e) => setPiege(e.target.value)} />
              </div>

              <p className="note-bas retour__joint">{t('retour.joint', { page: pathname, context: utilisateur ? 'membre' : undefined })}</p>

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
    </>
  )
}
