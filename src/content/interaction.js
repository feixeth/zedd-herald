// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Script de page. Deux repères, rien d'autre :
// - l'heure de la première interaction (clic ou touche), pour distinguer les
//   trackers chargés avant ; écouteurs retirés dès la première interaction ;
// - un clic « Refuser » ou « Accepter » dans un bandeau de cookies (y compris
//   dans un cadre du bandeau), pour vérifier que le site respecte le choix.
// Aucune saisie, aucun contenu de page, aucun cookie n'est lu.
// Construit comme script classique : consent.js est inclus, sans import.

import { detectConsentClick } from './consent.js'

;(() => {
  const api = globalThis.browser ?? globalThis.chrome
  if (!api?.runtime?.id) return

  const send = message => {
    try {
      const p = api.runtime.sendMessage(message)
      if (p?.catch) p.catch(() => {})
    } catch { /* extension rechargée : rien à faire */ }
  }
  const now = event => Math.round(performance.timeOrigin + event.timeStamp)

  if (window.top === window) {
    send({ type: 'WATCH_INTERACTION' })
    const EVENTS = ['pointerdown', 'keydown']
    const onFirst = event => {
      if (!event.isTrusted) return
      for (const name of EVENTS) removeEventListener(name, onFirst, true)
      send({ type: 'FIRST_INTERACTION', at: now(event) })
    }
    for (const name of EVENTS) addEventListener(name, onFirst, { capture: true, passive: true })
  }

  addEventListener('click', event => {
    if (!event.isTrusted) return
    const found = detectConsentClick(event.composedPath())
    if (found) send({ type: 'CONSENT_DECISION', decision: found.decision, cmp: found.cmp, at: now(event) })
  }, { capture: true, passive: true })
})()
