// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Construit src/lists/trackers.json à partir de :
//   - lists/sources/ddg-tds.json : snapshot de la liste DuckDuckGo (CC BY-NC-SA 4.0)
//   - lists/overrides.json       : corrections et ajouts manuels (FR/UE notamment)
// Usage : npm run lists:build   (npm run lists:fetch pour rafraîchir le snapshot)

import { readFileSync, writeFileSync, statSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = p => JSON.parse(readFileSync(resolve(ROOT, p), 'utf8'))

const tds = read('lists/sources/ddg-tds.json')
const ov = read('lists/overrides.json')
const policy = ov.policy

// ─── Correspondance catégories DuckDuckGo → catégories ZeddHerald ─────────────
// « Action Pixels » et « Ad Fraud » seuls ne font pas d'un outil d'analytics un
// acteur publicitaire (ContentSquare, Pingdom…) : ils ne servent qu'en dernier recours.
const ADV = ['Advertising', 'Ad Motivated Tracking']
const WEAK_ADV = ['Action Pixels', 'Ad Fraud']
const SOCIAL = ['Social Network', 'Social - Share', 'Social - Comment']
const ANALYTICS = ['Analytics', 'Audience Measurement', 'Third-Party Analytics Marketing', 'Session Replay']
const has = (cats, list) => cats.some(c => list.includes(c))

/**
 * @param {string[]} cats catégories DuckDuckGo
 * @param {string[]} owners entité du domaine et sa maison mère (« Google Ads » → « Google LLC »)
 * @returns {{k: string, c?: string} | null} null = aucune catégorie de tracking
 */
function trackingKind(cats, owners) {
  const is = list => owners.some(o => list.includes(o))
  const anyAdv = has(cats, ADV) || has(cats, WEAK_ADV)
  if (cats.includes('Tag Manager')) return { k: 'tag_manager' }
  if (cats.includes('Consent Management Platform')) return { k: 'cmp' }
  if (is(policy.marketingEntities) && (anyAdv || has(cats, ANALYTICS))) return { k: 'tracker', c: 'marketing' }
  if (is(policy.socialEntities) && (anyAdv || has(cats, SOCIAL))) return { k: 'tracker', c: 'social' }
  const major = is(policy.majorEntities)
  if (has(cats, ADV)) return { k: 'tracker', c: major ? 'advertising_major' : 'advertising' }
  if (has(cats, SOCIAL)) return { k: 'tracker', c: major ? 'advertising_major' : 'social' }
  if (has(cats, ANALYTICS)) return { k: 'tracker', c: 'analytics' }
  if (has(cats, WEAK_ADV)) return { k: 'tracker', c: major ? 'advertising_major' : 'advertising' }
  return null
}

// ─── Entités (propriétaires) ──────────────────────────────────────────────────
const entityNames = []
const entityIndex = new Map()
function ownerIdx(displayName) {
  if (!displayName) return undefined
  if (!entityIndex.has(displayName)) {
    entityIndex.set(displayName, entityNames.length)
    entityNames.push(displayName)
  }
  return entityIndex.get(displayName)
}
const entityDisplay = name => tds.entities[name]?.displayName ?? name

const entityOf = {}
for (const [domain, entity] of Object.entries(tds.domains)) {
  entityOf[domain] = ownerIdx(entityDisplay(entity))
}

// ─── Entrées issues de DuckDuckGo ─────────────────────────────────────────────
const fpRule = new RegExp(policy.fingerprintRulePattern, 'i')
const domains = {}

for (const [domain, t] of Object.entries(tds.trackers)) {
  if (/\.(site|org|net)$/.test(domain) && t.owner?.name?.includes('Test')) continue // trackers de test (EFF, DDG)
  const cats = t.categories ?? []
  const entity = tds.domains[domain] ?? t.owner?.ownedBy ?? t.owner?.name
  const owners = [entity, t.owner?.ownedBy, tds.entities[entity]?.ownedBy].filter(Boolean)
  const kind = trackingKind(cats, owners) ?? { k: 'tracker', c: 'other' }
  const e = { o: ownerIdx(entityDisplay(entity)) }

  if (t.default === 'block') {
    Object.assign(e, kind)
  } else {
    // Domaine mixte : neutre par défaut, tracking seulement sur les URL des règles.
    e.k = 'cdn'
    e.kTrack = kind.k
    if (kind.c) e.c = kind.c
  }
  const rules = (t.rules ?? [])
    .filter(r => r.action !== 'block-ctl-yt') // « click to load » YouTube : contenu intégré
    .map(r => [r.rule, r.action === 'ignore' ? 'i' : fpRule.test(r.rule) ? 'fp' : 'b'])
  // Domaine neutre : on garde les règles qui signalent du tracking.
  // Domaine pisteur : on ignore les règles « ignore » de DuckDuckGo, qui sont des
  // exceptions de compatibilité (« Allow to load… ») et non un verdict « neutre » ;
  // seules comptent les règles qui révèlent du fingerprinting.
  const useful = rules.filter(([, a]) => (e.k === 'cdn' ? a !== 'i' : a === 'fp'))
  if (useful.length) e.r = useful
  domains[domain] = e
}

// ─── Corrections manuelles ────────────────────────────────────────────────────
const KINDS = ['tracker', 'fingerprinter', 'tag_manager', 'cmp', 'cdn']
const CATS = ['advertising_major', 'advertising', 'social', 'analytics', 'marketing', 'other']

function override(domain, patch) {
  const e = domains[domain] ?? {}
  const { owner, ...rest } = patch
  delete rest.note // commentaire humain, pas une donnée
  Object.assign(e, rest)
  if (owner) e.o = ownerIdx(owner)
  if (e.k !== 'cdn') delete e.kTrack
  if (e.k !== 'tracker' && e.kTrack !== 'tracker') delete e.c
  if (!KINDS.includes(e.k)) throw new Error(`overrides: type inconnu pour ${domain} (${e.k})`)
  if (e.c && !CATS.includes(e.c)) throw new Error(`overrides: catégorie inconnue pour ${domain} (${e.c})`)
  domains[domain] = e
}

for (const d of ov.neutral) override(d, { k: 'cdn' })
for (const d of ov.cmps) override(d, { k: 'cmp' })
for (const d of ov.tagManagers) override(d, { k: 'tag_manager' })
for (const [d, patch] of Object.entries(ov.domains)) override(d, patch)
for (const [d, owner] of Object.entries(ov.fingerprinters)) {
  override(d, { k: 'fingerprinter', owner })
  delete domains[d].r
}

// Une entrée neutre sans règle n'a pas besoin de sa catégorie de tracking.
for (const e of Object.values(domains)) {
  if (e.k === 'cdn' && !e.r?.length) { delete e.kTrack; delete e.c }
}

// Ordre stable pour des diffs lisibles.
const sorted = Object.fromEntries(Object.entries(domains).sort(([a], [b]) => a.localeCompare(b)))

const counts = { domains: 0, trackers: 0, fingerprinters: 0, tag_managers: 0, cmps: 0, neutral: 0, rules: 0 }
for (const e of Object.values(sorted)) {
  counts.domains++
  counts.rules += e.r?.length ?? 0
  if (e.k === 'tracker') counts.trackers++
  else if (e.k === 'fingerprinter') counts.fingerprinters++
  else if (e.k === 'tag_manager') counts.tag_managers++
  else if (e.k === 'cmp') counts.cmps++
  else counts.neutral++
}

const fetchedAt = statSync(resolve(ROOT, 'lists/sources/ddg-tds.json')).mtime.toISOString().slice(0, 10)
const version = new Date().toISOString().slice(0, 10)

const output = {
  meta: {
    version,
    sources: [{
      name: 'DuckDuckGo Tracker Blocklist (TDS)',
      url: 'https://github.com/duckduckgo/tracker-blocklists',
      license: 'CC BY-NC-SA 4.0',
      builtWith: tds._builtWith,
      fetchedAt
    }, {
      name: 'ZeddHerald overrides (FR/UE)',
      url: 'https://github.com/feixeth/zedd-herald/blob/main/lists/overrides.json'
    }],
    counts
  },
  entities: entityNames,
  entityOf,
  domains: sorted,
  cnames: tds.cnames,
  reputation: ov.reputation
}

writeFileSync(resolve(ROOT, 'src/lists/trackers.json'), JSON.stringify(output) + '\n')
console.log(`✓ src/lists/trackers.json v${version}`, counts)
