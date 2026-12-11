// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Règles pures de l'observateur de comportement (src/content/behavior.js).

export const BEHAVIOR_EVENT = 'zeddherald:behavior'
export const BEHAVIOR_KINDS = ['canvas', 'webgl', 'audio', 'fonts']

// getParameter() : nom du fabricant et du modèle de la carte graphique.
export const UNMASKED_VENDOR = 0x9245
export const UNMASKED_RENDERER = 0x9246
// Un canvas d'empreinte fait au moins 16 × 16 pixels (texte dessiné puis relu).
export const MIN_CANVAS = 16
// Au-delà de ce nombre d'appels à document.fonts.check() : sondage de polices.
export const FONT_PROBES = 30

/**
 * Script à l'origine d'un appel, d'après une pile d'erreur (Chrome ou Firefox) :
 * la première adresse http(s), hors de l'extension. '' si l'appel vient d'un
 * script sans adresse (code évalué).
 */
export function scriptFromStack(stack) {
  for (const m of String(stack ?? '').matchAll(/(https?:\/\/[^\s()]+?)(?::\d+){1,2}\)?(?=\s|$)/g)) {
    return m[1]
  }
  return ''
}

/** Lecture d'un canvas qui ressemble à une empreinte. */
export function isCanvasFingerprint({ hadText, width, height }) {
  return !!hadText && width >= MIN_CANVAS && height >= MIN_CANVAS
}
