// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

import { describe, it, expect } from 'vitest'
import { createPageState, recordRequest, recordResponseHeaders, calculateScore } from '../src/core/analyzer.js'
import trackerList from '../src/lists/trackers.json'

// Mini-liste maîtrisée : les tests de logique ne dépendent pas du contenu réel.
const LIST = {
  trackers: {
    'doubleclick.net': 'advertising_major',
    'facebook.net': 'advertising_major',
    'googlesyndication.com': 'advertising_major',
    'criteo.com': 'advertising',
    'taboola.com': 'advertising',
    'outbrain.com': 'advertising',
    'adnxs.com': 'advertising',
    'rubicon.com': 'advertising',
    'matomo.cloud': 'analytics',
    'brevo.com': 'marketing',
    'snapchat.com': 'social'
  },
  fingerprinters: { 'fp-vendor.com': true, 'fp-other.com': true },
  tag_managers: { 'googletagmanager.com': true },
  cmps: { 'didomi.io': true },
  cdns: { 'jsdelivr.net': true },
  reputation: { 'amazon.fr': { penalty: 15, reason: 'first-party' } }
}

function page(url = 'https://www.exemple.fr/') {
  return createPageState(url, LIST)
}

describe('createPageState', () => {
  it('démarre à 100 sur une page HTTPS sans réputation', () => {
    const s = page()
    expect(s.domain).toBe('exemple.fr')
    expect(s.score).toBe(100)
    expect(s.label).toBe('Clean')
  })

  it('pénalise l’absence de HTTPS', () => {
    const s = page('http://exemple.fr/')
    expect(s.flags.hasHTTPS).toBe(false)
    expect(s.score).toBe(95)
  })

  it('applique la réputation du domaine visité dès l’ouverture', () => {
    const s = page('https://www.amazon.fr/')
    expect(s.reputation.penalty).toBe(15)
    expect(s.score).toBe(85)
  })

  it('refuse les pages non web', () => {
    for (const url of ['chrome://extensions', 'about:blank', 'moz-extension://x/popup.html', 'file:///tmp/a.html', '', undefined]) {
      expect(createPageState(url, LIST)).toBeNull()
    }
  })
})

describe('recordRequest', () => {
  it('ignore le first-party mais le compte dans le total', () => {
    const s = page()
    expect(recordRequest(s, 'https://cdn.exemple.fr/app.js', LIST)).toBe(false)
    expect(s.requests.total).toBe(1)
    expect(s.requests.thirdParty).toBe(0)
  })

  it('ne compte chaque domaine tiers qu’une fois', () => {
    const s = page()
    expect(recordRequest(s, 'https://securepubads.doubleclick.net/a', LIST)).toBe(true)
    expect(recordRequest(s, 'https://stats.doubleclick.net/b', LIST)).toBe(false)
    expect(s.requests.trackers).toEqual([{ domain: 'doubleclick.net', category: 'advertising_major' }])
    expect(s.requests.thirdParty).toBe(2)
    expect(s.score).toBe(80)
  })

  it('classe CDN, CMP, TMS et inconnus sans pénaliser CDN et CMP', () => {
    const s = page()
    recordRequest(s, 'https://cdn.jsdelivr.net/x.js', LIST)
    recordRequest(s, 'https://sdk.didomi.io/x.js', LIST)
    recordRequest(s, 'https://quelquechose.inconnu.io/x.js', LIST)
    expect(s.requests.cdns).toEqual(['jsdelivr.net'])
    expect(s.requests.cmps).toEqual(['didomi.io'])
    expect(s.requests.unknown).toEqual(['inconnu.io'])
    expect(s.score).toBe(100)
    recordRequest(s, 'https://www.googletagmanager.com/gtm.js', LIST)
    expect(s.score).toBe(97)
  })

  it('applique le fingerprinting une seule fois (−25)', () => {
    const s = page()
    recordRequest(s, 'https://a.fp-vendor.com/', LIST)
    recordRequest(s, 'https://b.fp-other.com/', LIST)
    expect(s.requests.fingerprinters).toHaveLength(2)
    expect(s.breakdown.fingerprinting).toBe(25)
    expect(s.score).toBe(75)
  })
})

describe('calculateScore : pénalités dégressives et plafonds', () => {
  function withTrackers(categories) {
    const s = page()
    s.requests.trackers = categories.map((category, i) => ({ domain: `t${i}.com`, category }))
    return calculateScore(s)
  }

  it('pub : 10, 8, 6 puis 4, plafonné à 30', () => {
    expect(withTrackers(['advertising']).breakdown.advertising).toBe(10)
    expect(withTrackers(Array(3).fill('advertising')).breakdown.advertising).toBe(24)
    expect(withTrackers(Array(4).fill('advertising')).breakdown.advertising).toBe(28)
    expect(withTrackers(Array(9).fill('advertising')).breakdown.advertising).toBe(30)
  })

  it('GAFAM : 20 chacun, plafond 40', () => {
    expect(withTrackers(Array(5).fill('advertising_major')).breakdown.advMajor).toBe(40)
  })

  it('analytics : 4, 3, 2 puis 1, plafond 12', () => {
    expect(withTrackers(Array(4).fill('analytics')).breakdown.analytics).toBe(10)
    expect(withTrackers(Array(20).fill('analytics')).breakdown.analytics).toBe(12)
  })

  it('catégorie inconnue → "other"', () => {
    expect(withTrackers(['bizarre', 'bizarre']).breakdown.other).toBe(6)
  })

  it('ne descend jamais sous 0', () => {
    const s = page('http://www.amazon.fr/')
    s.flags.hasThirdPartyCookies = true
    s.requests.fingerprinters = ['x.com']
    s.requests.tagManagers = ['a.com', 'b.com']
    s.requests.trackers = [
      ...Array(3).fill('advertising_major'), ...Array(9).fill('advertising'),
      ...Array(3).fill('social'), ...Array(5).fill('analytics')
    ].map((category, i) => ({ domain: `t${i}.com`, category }))
    expect(calculateScore(s).score).toBe(0)
  })
})

describe('recordResponseHeaders : cookies tiers', () => {
  const setCookie = [{ name: 'Set-Cookie', value: 'id=1' }]

  it('pénalise un Set-Cookie tiers une seule fois et garde la liste des domaines', () => {
    const s = page()
    recordRequest(s, 'https://criteo.com/a', LIST)
    expect(recordResponseHeaders(s, 'https://criteo.com/a', setCookie)).toBe(true)
    expect(recordResponseHeaders(s, 'https://criteo.com/b', setCookie)).toBe(false)
    recordResponseHeaders(s, 'https://x.taboola.com/', [{ name: 'set-cookie', value: 'b=2' }])
    expect(s.cookieDomains).toEqual(['criteo.com', 'taboola.com'])
    expect(s.breakdown.cookies).toBe(8)
  })

  it('ignore le first-party, les CDN, les CMP et les réponses sans cookie', () => {
    const s = page()
    recordRequest(s, 'https://cdn.jsdelivr.net/x.js', LIST)
    recordRequest(s, 'https://sdk.didomi.io/x.js', LIST)
    expect(recordResponseHeaders(s, 'https://www.exemple.fr/', setCookie)).toBe(false)
    expect(recordResponseHeaders(s, 'https://cdn.jsdelivr.net/x.js', setCookie)).toBe(false)
    expect(recordResponseHeaders(s, 'https://sdk.didomi.io/x.js', setCookie)).toBe(false)
    expect(recordResponseHeaders(s, 'https://criteo.com/', [{ name: 'Content-Type', value: 'text/html' }])).toBe(false)
    expect(s.flags.hasThirdPartyCookies).toBe(false)
  })
})

describe('server-side tagging dans le flux de requêtes', () => {
  it('détecte un sous-domaine first-party sGTM (cas manqué en v1.1)', () => {
    const s = page()
    expect(recordRequest(s, 'https://sgtm.exemple.fr/g/collect?v=2', LIST)).toBe(true)
    expect(s.sstWarning).toBe('GTM Server-Side')
    expect(s.requests.thirdParty).toBe(0)
  })
})

describe('liste réelle embarquée', () => {
  it('a la structure attendue', () => {
    for (const key of ['trackers', 'fingerprinters', 'tag_managers', 'cmps', 'cdns', 'reputation']) {
      expect(Object.keys(trackerList[key]).length).toBeGreaterThan(0)
    }
  })

  it('n’utilise que des catégories connues pour les trackers', () => {
    const allowed = new Set(['advertising_major', 'advertising', 'social', 'analytics', 'marketing'])
    const unknown = Object.entries(trackerList.trackers).filter(([, c]) => !allowed.has(c))
    expect(unknown).toEqual([])
  })
})
