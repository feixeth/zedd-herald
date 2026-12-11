// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// « Pourquoi ce score ? » : rattache chaque point perdu à une règle et à un
// domaine. Logique pure, sans texte : l'interface et l'export la traduisent.

import { PENALTIES, groupTrackers, loadedBeforeInteraction, penalizedAfterRefusal } from './rules.js'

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

function toEntry(state, { item, points, capped, included, uncounted }) {
  if (item.kinds) item = { ...item, observed: item.kinds }
  const domain = typeof item === 'string' ? item : item.domain
  const e = { domain, points }
  if (item.owner) e.owner = item.owner
  if (item.sameOwner) e.sameOwner = true
  if (item.via) e.via = item.via
  if (capped) e.capped = true
  if (included) e.included = true
  if (uncounted) e.uncounted = true
  if (item.afterRefusal) e.afterRefusal = true
  if (item.observed) e.observed = [...item.observed]
  if (item.firstParty) e.firstParty = true
  if (item.unattributed) e.unattributed = true
  else if (item.neutral) e.securityProbable = true
  if (typeof item === 'string' && state.cookiesAfterRefusal?.includes(item)) e.cookieAfterRefusal = true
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
  if (state.consent?.decision === 'refuse') {
    const tr = [...r.trackers].sort(byTime)
    const penal = tr.filter(penalizedAfterRefusal)
    const others = [...tr.filter(i => i.afterRefusal && !penalizedAfterRefusal(i)), ...r.fingerprinters.filter(i => i.afterRefusal)]
    const seen = new Set([...penal, ...others].map(i => i.domain))
    const cookies = (state.cookiesAfterRefusal ?? []).filter(d => !seen.has(d))
    add('consent', { type: 'fixed', points: PENALTIES.consent }, [
      ...spreadFixed(penal, b.consent ?? 0),
      ...[...others, ...cookies].map(item => ({ item, points: 0, uncounted: true }))
    ])
  }
  lines.push({ key: 'https', points: b.https, rule: { type: 'fixed', points: PENALTIES.https }, items: [] })
  const observed = state.observed ?? []
  const listed = r.fingerprinters.map(f => {
    const o = observed.find(x => x.domain === f.domain)
    return o ? { ...f, kinds: o.kinds } : f
  })
  const extra = observed.filter(o => !o.neutral && !r.fingerprinters.some(f => f.domain === o.domain))
  add('fingerprinting', { type: 'fixed', points: PENALTIES.fingerprinting }, [
    ...spreadFixed([...listed, ...extra], b.fingerprinting),
    ...observed.filter(o => o.neutral).map(item => ({ item, points: 0, uncounted: true }))
  ])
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

const byTime = (x, y) => (x.at ?? 0) - (y.at ?? 0)

/**
 * Résumé du choix de consentement, ou null s'il n'y en a pas.
 * ignored : trackers pénalisés contactés après un refus ; contacted : tous les
 * trackers et fingerprinters contactés après le refus ; cookies : domaines ayant
 * déposé un cookie après le refus.
 */
export function consentSummary(state) {
  const c = state.consent
  if (!c) return null
  const r = state.requests
  const after = [...r.trackers, ...r.fingerprinters].filter(i => i.afterRefusal)
  return {
    decision: c.decision, at: c.at, source: c.source, cmp: c.cmp ?? null,
    ignored: r.trackers.filter(penalizedAfterRefusal).length,
    contacted: after.length,
    cookies: (state.cookiesAfterRefusal ?? []).length
  }
}

/** Trackers (toutes catégories pénalisées) chargés avant la première interaction, ou null si inconnu. */
export function countBeforeInteraction(state) {
  if (!state.interaction) return null
  const r = state.requests
  return [...r.trackers, ...r.fingerprinters, ...r.tagManagers]
    .filter(i => loadedBeforeInteraction(state, i)).length
}
