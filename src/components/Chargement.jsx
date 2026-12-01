// =============================================================
// Chargement.jsx — Indicateur d'attente : un vinyle qui tourne.
// La rotation est animée avec GSAP (rotation infinie, vitesse constante).
// =============================================================
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { gsap, useGSAP } from '../animations/gsapSetup'

export default function Chargement() {
  const { t } = useTranslation()
  const disque = useRef(null)

  useGSAP(() => {
    // repeat: -1 = répéter à l'infini ; ease 'none' = vitesse constante
    gsap.to(disque.current, { rotation: 360, duration: 1.2, repeat: -1, ease: 'none' })
  })

  return (
    <div className="chargement" role="status">
      <div ref={disque} className="chargement__vinyle" aria-hidden="true" />
      <span>{t('commun.chargement')}</span>
    </div>
  )
}
