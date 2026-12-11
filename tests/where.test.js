// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

import { describe, it, expect } from 'vitest'
import trackerList from '../src/lists/trackers.json'
import table from '../src/lists/countries.json'
import { countryOf, pageActors, byCountry, countryShares, EU_EEA } from '../src/core/where.js'
import { createPageState, recordRequest, recordBehavior } from '../src/core/analyzer.js'
import { summarize } from '../src/core/journal.js'

describe('table des pays', () => {
  it('ne contient que des entreprises connues de la liste et des codes ISO valides', () => {
    const entities = new Set(trackerList.entities)
    const names = Object.keys(table.countries)
    expect(names.length).toBeGreaterThan(200)
    expect(names.filter(n => !entities.has(n))).toEqual([])
    const regions = new Intl.DisplayNames(['en'], { type: 'region' })
    for (const [name, code] of Object.entries(table.countries)) {
      expect(code, name).toMatch(/^[A-Z]{2}$/)
      expect(regions.of(code), name).not.toBe(code)
    }
  })

  it('couvre les grandes plateformes et les acteurs français courants', () => {
    for (const [name, code] of [['Google', 'US'], ['Facebook', 'US'], ['Microsoft', 'US'], ['Amazon.com', 'US'], ['ByteDance', 'CN'], ['Criteo', 'FR'], ['Didomi', 'FR'], ['Yandex', 'RU']]) {
      expect(countryOf(name), name).toBe(code)
    }
  })
})

describe('pays des acteurs', () => {
  it('hérite du pays du parent pour « Produit (Parent) »', () => {
    expect(countryOf('Google Analytics (Google)')).toBe('US')
    expect(countryOf('LinkedIn (Microsoft)')).toBe('US')
    expect(countryOf('Inconnu (Personne)')).toBeNull()
    expect(countryOf('')).toBeNull()
    expect(countryOf(null)).toBeNull()
  })

  it('regroupe par pays, inconnus en dernier, et calcule les parts hors UE', () => {
    const actors = ['Google', 'Criteo', 'Facebook', 'domaine-inconnu.com', 'Spotify']
    expect(byCountry(actors).map(g => [g.country, g.count])).toEqual([['US', 2], ['FR', 1], ['SE', 1], [null, 1]])
    expect(countryShares(actors)).toEqual({ known: 4, outsideEu: 0.5, us: 0.5 })
    expect(countryShares(['inconnu.fr'])).toEqual({ known: 0, outsideEu: null, us: null })
    expect(EU_EEA.has('NO')).toBe(true)
    expect(EU_EEA.has('GB')).toBe(false)
  })

  it('liste les acteurs d’une page sans le site ni les services neutres', () => {
    const list = {
      meta: {}, entities: ['Google', 'Criteo', 'Cloudflare'], entityOf: {},
      domains: { 'doubleclick.net': { k: 'tracker', c: 'advertising_major', o: 0 }, 'criteo.net': { k: 'tracker', c: 'advertising', o: 1 }, 'cloudflare.com': { k: 'cdn', o: 2 } },
      cnames: {}, reputation: {}
    }
    const s = createPageState('https://www.site.fr/', list)
    recordRequest(s, 'https://ad.doubleclick.net/x', list, 1)
    recordRequest(s, 'https://x.inconnu.io/t.js', list, 2)
    recordBehavior(s, 'canvas', 'https://static.criteo.net/a.js', list, '', 3)
    recordBehavior(s, 'canvas', 'https://challenges.cloudflare.com/a.js', list, '', 4)
    recordBehavior(s, 'fonts', 'https://www.site.fr/app.js', list, '', 5)
    expect(pageActors(s).sort()).toEqual(['Criteo', 'Google'])
  })
})

describe('fiches acteurs du journal', () => {
  it('listent les sites de chaque acteur, les plus visités d’abord', () => {
    const days = {
      '2026-12-10': {
        'a.fr': { n: 1, s: 60, a: ['Google', 'Criteo'], c: {} },
        'b.fr': { n: 5, s: 70, a: ['Google'], c: {} },
        'c.fr': { n: 2, s: 90, a: ['Google'], c: {} }
      }
    }
    const sum = summarize(days, '2026-12-01', '2026-12-10')
    expect(sum.actors.map(a => [a.name, a.sites, a.domains])).toEqual([['Google', 3, ['b.fr', 'c.fr', 'a.fr']], ['Criteo', 1, ['a.fr']]])
  })
})
