// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

import { describe, it, expect } from 'vitest'
import { getRootDomain, extractHostname, isAnalyzableUrl } from '../src/core/domain.js'
import { classifyDomain } from '../src/core/classify.js'
import { detectSst } from '../src/core/sst.js'
import { scoreLabel, scoreColor, degressive, groupTrackers, NEUTRAL_COLOR } from '../src/core/rules.js'

describe('domain', () => {
  it('extrait le domaine racine', () => {
    expect(getRootDomain('www.exemple.fr')).toBe('exemple.fr')
    expect(getRootDomain('a.b.exemple.fr')).toBe('exemple.fr')
    expect(getRootDomain('shop.exemple.co.uk')).toBe('exemple.co.uk')
    expect(getRootDomain(null)).toBeNull()
  })

  it('extrait le hostname en minuscules', () => {
    expect(extractHostname('https://WWW.Exemple.FR/x')).toBe('www.exemple.fr')
    expect(extractHostname('pas une url')).toBeNull()
  })

  it('n’analyse que http(s)', () => {
    expect(isAnalyzableUrl('https://a.fr')).toBe(true)
    expect(isAnalyzableUrl('HTTP://a.fr')).toBe(true)
    expect(isAnalyzableUrl('edge://settings')).toBe(false)
  })
})

describe('classifyDomain', () => {
  const list = {
    fingerprinters: { 'both.com': true },
    cdns: { 'both.com': true, 'cdn.com': true },
    trackers: { 'ads.com': 'advertising' },
    tag_managers: {}, cmps: { 'cmp.io': true }
  }

  it('respecte l’ordre de priorité (fingerprinter avant CDN)', () => {
    expect(classifyDomain('both.com', list).type).toBe('fingerprinter')
  })

  it('remonte au domaine racine', () => {
    expect(classifyDomain('x.ads.com', list)).toEqual({ type: 'tracker', category: 'advertising' })
    expect(classifyDomain('sdk.cmp.io', list).type).toBe('cmp')
  })

  it('renvoie unknown sinon', () => {
    expect(classifyDomain('rien.org', list).type).toBe('unknown')
  })
})

describe('detectSst', () => {
  const at = (url, pageDomain = 'exemple.fr') => {
    const hostname = extractHostname(url)
    return detectSst({ url, hostname, requestRoot: getRootDomain(hostname), pageDomain })
  }

  it('repère les sous-domaines first-party typiques', () => {
    expect(at('https://sgtm.exemple.fr/x')).toBe('GTM Server-Side')
    expect(at('https://cdtm.exemple.fr/x')).toBe('Commanders Act')
    expect(at('https://smetrics.exemple.fr/b/ss')).toBe('Adobe (collecte first-party)')
  })

  it('repère un conteneur GTM servi depuis le domaine du site', () => {
    expect(at('https://www.exemple.fr/gtm.js?id=GTM-ABC')).toBe('GTM Server-Side')
    expect(at('https://data.exemple.fr/g/collect?v=2')).toBe('GTM Server-Side')
  })

  it('repère les points de collecte server-side tiers connus', () => {
    expect(at('https://collect.tealiumiq.com/event')).toBe('Tealium EventStream')
    expect(at('https://abc.stape.io/x')).toBe('Stape (GTM Server-Side)')
  })

  it('évite les faux positifs de v1.1', () => {
    expect(at('https://www.googletagmanager.com/gtm.js?id=GTM-ABC')).toBeNull()
    expect(at('https://mygtm.exemple.fr/x')).toBeNull()
    expect(at('https://www.exemple.fr/assets/gtm.json')).toBeNull()
    expect(at('https://www.exemple.fr/')).toBeNull()
    expect(at('https://cdn.segment.com/analytics.js')).toBeNull()
    expect(at('https://tags.tiqcdn.com/utag/x.js')).toBeNull()
  })
})

describe('rules', () => {
  it('libellés et couleurs aux seuils', () => {
    expect([100, 80, 79, 60, 59, 30, 29, 0].map(scoreLabel))
      .toEqual(['Clean', 'Clean', 'Moderate', 'Moderate', 'Intrusive', 'Intrusive', 'Aggressive', 'Aggressive'])
    expect(scoreColor(90)).toBe('#22c55e')
    expect(scoreColor(undefined)).toBe(NEUTRAL_COLOR)
  })

  it('degressive', () => {
    expect(degressive(0, { steps: [5], rest: 1, max: 10 })).toBe(0)
    expect(degressive(3, { steps: [5], rest: 1, max: 10 })).toBe(7)
    expect(degressive(50, { steps: [5], rest: 1, max: 10 })).toBe(10)
  })

  it('groupTrackers tolère undefined', () => {
    expect(groupTrackers(undefined).advertising).toEqual([])
  })
})
