// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import trackerList from '../src/lists/trackers.json'
import { createPageState, recordRequest, recordResponseHeaders, watchInteraction, recordInteraction } from '../src/core/analyzer.js'
import { explainScore, countBeforeInteraction } from '../src/core/explain.js'
import { analyzeCapture } from '../src/core/replay.js'

const LIST = {
  meta: { version: 'test' },
  entities: ['Google'],
  entityOf: {},
  domains: {
    'doubleclick.net': { k: 'tracker', c: 'advertising_major', o: 0 },
    'googlesyndication.com': { k: 'tracker', c: 'advertising_major', o: 0 },
    'facebook.net': { k: 'tracker', c: 'advertising_major' },
    'criteo.com': { k: 'tracker', c: 'advertising' },
    'taboola.com': { k: 'tracker', c: 'advertising' },
    'fp-a.com': { k: 'fingerprinter' },
    'fp-b.com': { k: 'fingerprinter' }
  },
  cnames: {},
  reputation: {}
}

const sum = lines => lines.reduce((a, l) => a + l.points, 0)
const line = (lines, key) => lines.find(l => l.key === key)

describe('explainScore', () => {
  it('rattache chaque point à un domaine, dans l’ordre d’arrivée', () => {
    const s = createPageState('https://exemple.fr/', LIST)
    recordRequest(s, 'https://a.criteo.com/x', LIST)
    recordRequest(s, 'https://b.taboola.com/x', LIST)
    const adv = line(explainScore(s), 'advertising')
    expect(adv.points).toBe(18)
    expect(adv.items).toEqual([{ domain: 'criteo.com', points: 10 }, { domain: 'taboola.com', points: 8 }])
    expect(adv.rule).toMatchObject({ type: 'degressive', steps: [10, 8, 6], max: 30 })
  })

  it('marque les éléments au-delà du plafond', () => {
    const s = createPageState('https://exemple.fr/', LIST)
    for (const d of ['doubleclick.net', 'googlesyndication.com', 'facebook.net']) recordRequest(s, `https://${d}/x`, LIST)
    const major = line(explainScore(s), 'advMajor')
    expect(major.points).toBe(40)
    expect(major.items.map(i => i.points)).toEqual([20, 20, 0])
    expect(major.items[2].capped).toBe(true)
  })

  it('porte une pénalité unique sur le premier élément', () => {
    const s = createPageState('https://exemple.fr/', LIST)
    recordRequest(s, 'https://fp-a.com/x', LIST)
    recordRequest(s, 'https://fp-b.com/x', LIST)
    recordResponseHeaders(s, 'https://fp-a.com/x', [{ name: 'Set-Cookie' }])
    const lines = explainScore(s)
    expect(line(lines, 'fingerprinting').items).toEqual([{ domain: 'fp-a.com', points: 25 }, { domain: 'fp-b.com', points: 0, included: true }])
    expect(line(lines, 'cookies').items).toEqual([{ domain: 'fp-a.com', points: 8 }])
  })

  it('explique HTTPS et réputation, sans domaine', () => {
    const list = { ...LIST, reputation: { 'exemple.fr': { penalty: 15, reason: { fr: 'raison', en: 'reason' } } } }
    const s = createPageState('http://exemple.fr/', list)
    const lines = explainScore(s)
    expect(line(lines, 'reputation')).toMatchObject({ points: 15, reason: { fr: 'raison' } })
    expect(line(lines, 'https').points).toBe(5)
    expect(sum(lines)).toBe(100 - s.score)
  })

  it('totalise exactement les points perdus sur chaque site du banc', () => {
    const dir = resolve(dirname(fileURLToPath(import.meta.url)), 'fixtures/sites')
    for (const f of readdirSync(dir).filter(n => n.endsWith('.json'))) {
      const s = analyzeCapture(JSON.parse(readFileSync(resolve(dir, f), 'utf8')), trackerList)
      const lines = explainScore(s)
      const lost = sum(lines)
      expect(Math.max(0, 100 - lost), f).toBe(s.score)
      for (const l of lines) {
        if (l.items.length) expect(l.items.reduce((a, i) => a + i.points, 0), `${f} ${l.key}`).toBe(l.points)
      }
    }
  })
})

describe('première interaction', () => {
  it('est inconnue tant que la page n’est pas surveillée (fichier HAR)', () => {
    const s = createPageState('https://exemple.fr/', LIST)
    recordRequest(s, 'https://criteo.com/x', LIST, 1000)
    expect(countBeforeInteraction(s)).toBeNull()
    expect(line(explainScore(s), 'advertising').items[0].beforeInteraction).toBeUndefined()
  })

  it('distingue les trackers chargés avant et après le premier clic', () => {
    const s = createPageState('https://exemple.fr/', LIST)
    watchInteraction(s)
    recordRequest(s, 'https://criteo.com/x', LIST, 1000)
    expect(countBeforeInteraction(s)).toBe(1)
    expect(recordInteraction(s, 2000)).toBe(true)
    expect(recordInteraction(s, 3000)).toBe(false) // seule la première compte
    recordRequest(s, 'https://taboola.com/x', LIST, 2500)
    expect(countBeforeInteraction(s)).toBe(1)
    const items = line(explainScore(s), 'advertising').items
    expect(items.map(i => i.beforeInteraction)).toEqual([true, false])
  })

  it('ignore une interaction sur une page non surveillée', () => {
    const s = createPageState('https://exemple.fr/', LIST)
    expect(recordInteraction(s, 1000)).toBe(false)
    expect(s.interaction).toBeNull()
  })
})

describe('cookies et première interaction', () => {
  it('ne date pas les domaines de cookies (pas d’horodatage)', () => {
    const s = createPageState('https://exemple.fr/', LIST)
    watchInteraction(s)
    recordInteraction(s, 1000)
    recordResponseHeaders(s, 'https://criteo.com/x', [{ name: 'Set-Cookie' }])
    expect(line(explainScore(s), 'cookies').items[0].beforeInteraction).toBeUndefined()
  })
})
