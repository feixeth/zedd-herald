// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Repère la première interaction (clic ou touche) sur la page, pour distinguer
// les trackers chargés avant. Ne lit rien d'autre : ni contenu, ni saisie, ni
// position. Les écouteurs sont retirés dès la première interaction.
// Script classique (pas de module) : aucune dépendance.

;(() => {
  const api = globalThis.browser ?? globalThis.chrome
  if (!api?.runtime?.id) return

  const send = message => {
    try {
      const p = api.runtime.sendMessage(message)
      if (p?.catch) p.catch(() => {})
    } catch { /* extension rechargée : rien à faire */ }
  }

  send({ type: 'WATCH_INTERACTION' })

  const EVENTS = ['pointerdown', 'keydown']
  const onFirst = event => {
    if (!event.isTrusted) return
    for (const name of EVENTS) removeEventListener(name, onFirst, true)
    send({ type: 'FIRST_INTERACTION', at: Math.round(performance.timeOrigin + event.timeStamp) })
  }
  for (const name of EVENTS) addEventListener(name, onFirst, { capture: true, passive: true })
})()
