// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Banc de régression : des captures réelles (tests/fixtures/sites, produites par
// `npm run capture`) rejouées dans l'analyseur avec la liste embarquée.
// Tout changement de liste ou de pondération modifie l'instantané : relire le
// diff, puis `npx vitest -u` pour l'accepter.

import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import trackerList from '../src/lists/trackers.json'
import { analyzeCapture } from '../src/core/replay.js'

const DIR = resolve(dirname(fileURLToPath(import.meta.url)), 'fixtures/sites')
const fixtures = readdirSync(DIR).filter(f => f.endsWith('.json'))
  .map(f => JSON.parse(readFileSync(resolve(DIR, f), 'utf8')))

function summary(state) {
  const r = state.requests
  return {
    score: state.score,
    label: state.label,
    penalties: Object.fromEntries(Object.entries(state.breakdown).filter(([, v]) => v > 0)),
    trackers: r.trackers.map(t => `${t.domain} [${t.category}]`).sort(),
    fingerprinters: r.fingerprinters.map(f => f.domain).sort(),
    tagManagers: r.tagManagers.map(t => t.domain).sort(),
    cmps: r.cmps.map(c => c.domain).sort(),
    cookieDomains: [...state.cookieDomains].sort(),
    sst: state.sstWarning,
    cname: state.cname
  }
}

const results = Object.fromEntries(fixtures.map(f => [f.id, analyzeCapture(f, trackerList)]))

describe('banc de régression (sites réels)', () => {
  it('a des captures', () => {
    expect(fixtures.length).toBeGreaterThanOrEqual(5)
  })

  for (const f of fixtures) {
    it(`${f.id} (capturé le ${f.capturedAt})`, () => {
      expect(summary(results[f.id])).toMatchSnapshot()
    })
  }
})

describe('garde-fous de calibrage', () => {
  const r = id => results[id]

  it('Wikipédia reste Clean', () => {
    expect(r('wikipedia.org').score).toBeGreaterThanOrEqual(80)
  })

  it('service-public.fr ne charge aucun tracker publicitaire', () => {
    const s = r('service-public.fr')
    expect(s.breakdown.advMajor + s.breakdown.advertising).toBe(0)
  })

  it('une boutique Shopify n’est pas pénalisée pour sa plateforme', () => {
    const s = r('allbirds.com')
    expect(s.requests.fingerprinters.map(f => f.domain)).not.toContain('shopify.com')
    expect(s.requests.cdns.map(c => c.domain)).toContain('shopify.com')
  })

  it('Amazon n’est pas Clean : réputation first-party et régie du groupe signalée', () => {
    const s = r('amazon.fr')
    expect(s.reputation?.penalty).toBeGreaterThan(0)
    expect(s.requests.trackers.some(t => t.sameOwner)).toBe(true)
    expect(s.score).toBeLessThan(80)
  })
})
