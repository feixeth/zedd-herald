// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// « Pourquoi ce score ? » : rattache chaque point perdu à une règle et à un
// domaine. Logique pure, sans texte : l'interface et l'export la traduisent.

import { PENALTIES, groupTrackers, loadedBeforeInteraction } from './rules.js'

/**
 * Répartit une pénalité dégressive entre les éléments, dans leur ordre d'arrivée.
 * Un élément arrivé après le plafond coûte 0 (capped: true).
 */
function spreadDegressive(items, { steps, rest, max }) {
  let total = 0
  return items.map((item, i) => {
    const cost = Math.max(0, Math.min(steps[i] ?? rest, max - total))
    total += cost
    return { item, points: cost, capped: cost === 0 }
  })
}

/** Pénalité unique : portée par le premier élément, les suivants sont inclus. */
function spreadFixed(items, points) {
  return items.map((item, i) => ({ item, points: i === 0 ? points : 0, included: i > 0 }))
}

function toEntry(state, { item, points, capped, included }) {
  const domain = typeof item === 'string' ? item : item.domain
  const e = { domain, points }
  if (item.owner) e.owner = item.owner
  if (item.sameOwner) e.sameOwner = true
  if (item.via) e.via = item.via
  if (capped) e.capped = true
  if (included) e.included = true
  const before = loadedBeforeInteraction(state, item)
  if (before != null) e.beforeInteraction = before
  return e
}

/**
 * @returns {{key: string, points: number, rule: object, items: object[]}[]}
 *   une ligne par critère, dans l'ordre d'affichage ; points = pénalité de la ligne
 *   (la somme des points des lignes vaut 100 − score, sauf si le score est borné à 0).
 */
export function explainScore(state) {
  const r = state.requests
  const b = state.breakdown
  const g = groupTrackers(r.trackers)
  const lines = []
  const add = (key, rule, spread) => lines.push({
    key, points: b[key] ?? 0, rule, items: spread.map(x => toEntry(state, x))
  })

  if (state.reputation) {
    lines.push({ key: 'reputation', points: b.reputation, rule: { type: 'reputation' }, items: [], reason: state.reputation.reason })
  }
  lines.push({ key: 'https', points: b.https, rule: { type: 'fixed', points: PENALTIES.https }, items: [] })
  add('fingerprinting', { type: 'fixed', points: PENALTIES.fingerprinting }, spreadFixed(r.fingerprinters, b.fingerprinting))
  const degressive = [
    ['advMajor', g.advertising_major], ['advertising', g.advertising], ['social', g.social],
    ['analytics', g.analytics], ['marketing', g.marketing], ['other', g.other]
  ]
  for (const [key, items] of degressive) {
    add(key, { type: 'degressive', ...PENALTIES[key] }, spreadDegressive(items, PENALTIES[key]))
  }
  add('tagManagers', { type: 'degressive', ...PENALTIES.tagManagers }, spreadDegressive(r.tagManagers, PENALTIES.tagManagers))
  add('cookies', { type: 'fixed', points: PENALTIES.cookies }, spreadFixed(state.cookieDomains, b.cookies))
  return lines
}

/** Trackers (toutes catégories pénalisées) chargés avant la première interaction, ou null si inconnu. */
export function countBeforeInteraction(state) {
  if (!state.interaction) return null
  const r = state.requests
  return [...r.trackers, ...r.fingerprinters, ...r.tagManagers]
    .filter(i => loadedBeforeInteraction(state, i)).length
}
