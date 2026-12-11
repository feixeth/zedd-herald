// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// « Qui et où » : pays du siège des acteurs. Table tenue à la main
// (src/lists/countries.json) ; une entité « Produit (Parent) » hérite du pays
// de son parent. Logique pure.

import table from '../lists/countries.json'

// Union européenne et Espace économique européen (RGPD applicable directement).
export const EU_EEA = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU',
  'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO'
])

const PARENT = /\(([^()]+)\)\s*$/

/** Code pays (ISO 3166-1) du siège d'un acteur, ou null si inconnu. */
export function countryOf(name, countries = table.countries) {
  if (!name) return null
  if (countries[name]) return countries[name]
  const parent = name.match(PARENT)?.[1]
  return (parent && countries[parent]) || null
}

/** Acteurs d'une page (propriétaire, sinon domaine), sans le site lui-même. */
export function pageActors(state) {
  const r = state.requests
  const names = new Set()
  for (const i of [...r.trackers, ...r.fingerprinters, ...r.tagManagers]) names.add(i.owner || i.domain)
  for (const o of state.observed ?? []) if (!o.neutral && !o.firstParty) names.add(o.owner || o.domain)
  return [...names]
}

/**
 * Répartition d'acteurs par pays : [{ country, count, actors }] du plus au moins
 * représenté, pays inconnu (country: null) en dernier.
 */
export function byCountry(actors, countries = table.countries) {
  const groups = new Map()
  for (const name of actors) {
    const c = countryOf(name, countries)
    const g = groups.get(c) ?? { country: c, count: 0, actors: [] }
    g.count++
    g.actors.push(name)
    groups.set(c, g)
  }
  return [...groups.values()].sort((a, b) =>
    (a.country === null) - (b.country === null) || b.count - a.count || String(a.country).localeCompare(String(b.country)))
}

/**
 * Parts d'acteurs (au pays connu) hors UE/EEE et aux États-Unis.
 * @returns {{known: number, outsideEu: number|null, us: number|null}}
 */
export function countryShares(actors, countries = table.countries) {
  const known = actors.map(a => countryOf(a, countries)).filter(Boolean)
  if (!known.length) return { known: 0, outsideEu: null, us: null }
  return {
    known: known.length,
    outsideEu: known.filter(c => !EU_EEA.has(c)).length / known.length,
    us: known.filter(c => c === 'US').length / known.length
  }
}
