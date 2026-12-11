// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Source unique des seuils, couleurs et pénalités.
// Partagée par le service worker (calcul + badge) et la popup (affichage).

export const LEVELS = [
  { min: 80, label: 'Clean',      color: '#22c55e' },
  { min: 60, label: 'Moderate',   color: '#f59e0b' },
  { min: 30, label: 'Intrusive',  color: '#ef4444' },
  { min: 0,  label: 'Aggressive', color: '#991b1b' }
]

export const NEUTRAL_COLOR = '#64748b'

function levelFor(score) {
  return LEVELS.find(l => score >= l.min) ?? LEVELS[LEVELS.length - 1]
}

export function scoreLabel(score) {
  return levelFor(score).label
}

export function scoreColor(score) {
  if (typeof score !== 'number') return NEUTRAL_COLOR
  return levelFor(score).color
}

/** Couleur du score pour les pages, selon le thème (variables de theme.css). */
export function scoreVar(score) {
  if (typeof score !== 'number') return 'var(--zh-score-neutral)'
  return `var(--zh-score-${levelFor(score).label.toLowerCase()})`
}

// Pénalités. `steps` = coût du 1er, 2e, 3e… élément d'une catégorie,
// `rest` = coût de chaque élément suivant, `max` = plafond de la catégorie.
export const PENALTIES = {
  https:          5,
  cookies:        8,
  fingerprinting: 25,
  tagManagers:    { steps: [], rest: 3, max: 6 },
  advMajor:       { steps: [], rest: 20, max: 40 },
  advertising:    { steps: [10, 8, 6], rest: 4, max: 30 },
  social:         { steps: [], rest: 8, max: 16 },
  analytics:      { steps: [4, 3, 2], rest: 1, max: 12 },
  marketing:      { steps: [4, 3], rest: 2, max: 8 },
  other:          { steps: [], rest: 3, max: 9 },
  // Trackers publicitaires, sociaux, marketing ou inconnus contactés après votre refus.
  consent:        15
}

// Catégories de trackers dont la présence après un refus est pénalisée.
// La mesure d'audience peut être exemptée de consentement (CNIL) : signalée sans pénalité.
export const REFUSAL_PENALIZED = new Set(['advertising_major', 'advertising', 'social', 'marketing', 'other'])

/** Le tracker compte-t-il dans la pénalité « refus ignoré » ? */
export function penalizedAfterRefusal(item) {
  return !!item?.afterRefusal && REFUSAL_PENALIZED.has(item.category ?? 'other')
}

export function degressive(count, { steps, rest, max }) {
  let total = 0
  for (let i = 0; i < count; i++) total += steps[i] ?? rest
  return Math.min(total, max)
}

export const TRACKER_CATEGORIES = ['advertising_major', 'advertising', 'social', 'analytics', 'marketing']

export function groupTrackers(trackers) {
  const out = { advertising_major: [], advertising: [], social: [], analytics: [], marketing: [], other: [] }
  for (const t of trackers ?? []) {
    ;(out[t.category] ?? out.other).push(t)
  }
  return out
}

/** Nombre de domaines tiers distincts vus sur la page. */
export function thirdPartyDomainCount(state) {
  const r = state.requests
  return r.trackers.length + r.fingerprinters.length + r.tagManagers.length + r.cmps.length + r.cdns.length + r.unknown.length
}

/** Un élément (tracker…) a-t-il été chargé avant la première interaction ? null si inconnu. */
export function loadedBeforeInteraction(state, item) {
  // Les domaines de cookies sont de simples chaînes : pas d'horodatage.
  if (!state.interaction || typeof item !== 'object' || item?.at == null) return null
  return state.interaction.at == null || item.at < state.interaction.at
}
