// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

import { describe, it, expect } from 'vitest'
import { createPageState, recordRequest, recordResponseHeaders, calculateScore, thirdPartyDomainCount } from '../src/core/analyzer.js'
import trackerList from '../src/lists/trackers.json'

// Mini-liste maîtrisée, au format produit par scripts/build-lists.mjs :
// les tests de logique ne dépendent pas du contenu réel.
const T = (c, o) => ({ k: 'tracker', c, ...(o !== undefined && { o }) })
const LIST = {
  meta: { version: 'test' },
  entities: ['Google', 'Amazon', 'Criteo'],
  entityOf: { 'amazon.fr': 1, 'amazon-adsystem.com': 1 },
  domains: {
    'doubleclick.net': T('advertising_major', 0),
    'facebook.net': T('advertising_major'),
    'googlesyndication.com': T('advertising_major', 0),
    'amazon-adsystem.com': T('advertising_major', 1),
    'criteo.com': T('advertising', 2),
    'taboola.com': T('advertising'),
    'outbrain.com': T('advertising'),
    'adnxs.com': T('advertising'),
    'rubicon.com': T('advertising'),
    'matomo.cloud': T('analytics'),
    'brevo.com': T('marketing'),
    'snapchat.com': T('social'),
    'fp-vendor.com': { k: 'fingerprinter' },
    'fp-other.com': { k: 'fingerprinter' },
    'googletagmanager.com': { k: 'tag_manager', o: 0 },
    'didomi.io': { k: 'cmp' },
    'jsdelivr.net': { k: 'cdn', kTrack: 'tracker', c: 'other', r: [['jsdelivr\\.net/npm/@fingerprintjs', 'fp'], ['jsdelivr\\.net/npm/tracker-lib', 'b']] },
    'google.com': { k: 'cdn', kTrack: 'tracker', c: 'advertising_major', o: 0, r: [['google\\.com/pagead/', 'b']] }
  },
  cnames: { 'metrics.exemple.fr': 'abc.criteo.com' },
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
    expect(s.requests.trackers).toEqual([{ domain: 'doubleclick.net', category: 'advertising_major', owner: 'Google' }])
    expect(s.requests.thirdParty).toBe(2)
    expect(s.score).toBe(80)
  })

  it('classe CDN, CMP, TMS et inconnus sans pénaliser CDN et CMP', () => {
    const s = page()
    recordRequest(s, 'https://cdn.jsdelivr.net/x.js', LIST)
    recordRequest(s, 'https://sdk.didomi.io/x.js', LIST)
    recordRequest(s, 'https://quelquechose.inconnu.io/x.js', LIST)
    expect(s.requests.cdns.map(c => c.domain)).toEqual(['jsdelivr.net'])
    expect(s.requests.cmps.map(c => c.domain)).toEqual(['didomi.io'])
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

describe('règles par URL, propriétaires et CNAME', () => {
  it('un domaine mixte reste neutre hors règles puis devient tracker', () => {
    const s = page()
    recordRequest(s, 'https://www.google.com/recaptcha/api.js', LIST)
    expect(s.requests.cdns.map(c => c.domain)).toEqual(['google.com'])
    expect(s.score).toBe(100)
    recordRequest(s, 'https://www.google.com/pagead/1p-conversion/123', LIST)
    expect(s.requests.cdns).toEqual([])
    expect(s.requests.trackers).toEqual([{ domain: 'google.com', category: 'advertising_major', owner: 'Google' }])
    expect(s.score).toBe(80)
  })

  it('une règle de fingerprinting sur un CDN déclenche la pénalité', () => {
    const s = page()
    recordRequest(s, 'https://cdn.jsdelivr.net/npm/jquery@3/dist/jquery.min.js', LIST)
    expect(s.breakdown.fingerprinting).toBe(0)
    recordRequest(s, 'https://cdn.jsdelivr.net/npm/@fingerprintjs/fingerprintjs@3/dist/fp.min.js', LIST)
    expect(s.requests.fingerprinters.map(f => f.domain)).toEqual(['jsdelivr.net'])
    expect(s.breakdown.fingerprinting).toBe(25)
  })

  it('signale un tracker du même propriétaire que le site sans l’exempter', () => {
    const s = page('https://www.amazon.fr/')
    expect(s.owner).toBe('Amazon')
    recordRequest(s, 'https://aax-eu.amazon-adsystem.com/x', LIST)
    expect(s.requests.trackers[0]).toMatchObject({ domain: 'amazon-adsystem.com', owner: 'Amazon', sameOwner: true })
    expect(s.score).toBe(65) // −15 réputation, −20 GAFAM
  })

  it('démasque un sous-domaine first-party CNAMé vers un tracker', () => {
    const s = page()
    expect(recordRequest(s, 'https://metrics.exemple.fr/b/ss/x', LIST)).toBe(true)
    expect(s.requests.trackers).toEqual([{ domain: 'criteo.com', category: 'advertising', owner: 'Criteo', via: 'cname' }])
    expect(s.cname).toBe('criteo.com')
    expect(s.sstWarning).toBeNull()
    expect(s.score).toBe(90)
  })

  it('compte les domaines tiers distincts, pas les requêtes', () => {
    const s = page()
    recordRequest(s, 'https://a.criteo.com/1', LIST)
    recordRequest(s, 'https://b.criteo.com/2', LIST)
    recordRequest(s, 'https://cdn.jsdelivr.net/x.js', LIST)
    recordRequest(s, 'https://cdn.inconnu.io/x.js', LIST)
    expect(s.requests.thirdParty).toBe(4)
    expect(thirdPartyDomainCount(s)).toBe(3)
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
  const kind = url => {
    const s = createPageState('https://www.site-test.fr/', trackerList)
    recordRequest(s, url, trackerList)
    const r = s.requests
    for (const [k, items] of Object.entries({ tracker: r.trackers, fingerprinter: r.fingerprinters, tag_manager: r.tagManagers, cmp: r.cmps, cdn: r.cdns })) {
      if (items.length) return k === 'tracker' ? `tracker:${items[0].category}` : k
    }
    return r.unknown.length ? 'unknown' : 'first-party'
  }

  it('a des métadonnées et une source attribuée', () => {
    expect(trackerList.meta.version).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(trackerList.meta.sources[0].license).toBe('CC BY-NC-SA 4.0')
    expect(trackerList.meta.counts.trackers).toBeGreaterThan(300)
  })

  it('ne classe plus en fingerprinting les faux positifs de la v1.1', () => {
    expect(kind('https://cdnjs.cloudflare.com/ajax/libs/jquery/3.7.1/jquery.min.js')).toBe('cdn')
    expect(kind('https://cdn.shopify.com/s/files/1/theme.js')).toBe('cdn')
    expect(kind('https://static.hotjar.com/c/hotjar-1.js')).toBe('tracker:analytics')
    expect(kind('https://cdn.taboola.com/libtrc/x/loader.js')).toBe('tracker:advertising')
    expect(kind('https://www.clarity.ms/tag/abc')).toBe('tracker:analytics')
  })

  it('classe correctement les grands acteurs', () => {
    expect(kind('https://securepubads.g.doubleclick.net/tag/js/gpt.js')).toBe('tracker:advertising_major')
    expect(kind('https://www.google-analytics.com/g/collect')).toBe('tracker:advertising_major')
    expect(kind('https://www.googletagmanager.com/gtm.js?id=GTM-X')).toBe('tag_manager')
    expect(kind('https://connect.facebook.net/fr_FR/fbevents.js')).toBe('tracker:advertising_major')
    expect(kind('https://snap.licdn.com/li.lms-analytics/insight.min.js')).toBe('tracker:social')
    expect(kind('https://static.criteo.net/js/ld/publishertag.js')).toBe('tracker:advertising')
    expect(kind('https://sdk.privacy-center.org/loader.js')).toBe('cmp')
    expect(kind('https://logs1412.xiti.com/hit.xiti')).toBe('tracker:analytics')
  })

  it('distingue reCAPTCHA (neutre) des conversions Google Ads', () => {
    expect(kind('https://www.google.com/recaptcha/api.js')).toBe('cdn')
    expect(kind('https://www.google.com/pagead/1p-user-list/123')).toBe('tracker:advertising_major')
  })

  it('repère un vrai fournisseur de fingerprinting', () => {
    expect(kind('https://fpnpmcdn.net/v3/abc')).not.toBe('fingerprinter') // inconnu : pas de faux positif
    expect(kind('https://h.online-metrix.net/fp/tags.js')).toBe('fingerprinter')
    expect(kind('https://js.datadome.co/tags.js')).toBe('fingerprinter')
  })

  it('n’utilise que des types et catégories connus', () => {
    const kinds = new Set(['tracker', 'fingerprinter', 'tag_manager', 'cmp', 'cdn'])
    const cats = new Set(['advertising_major', 'advertising', 'social', 'analytics', 'marketing', 'other'])
    const bad = Object.entries(trackerList.domains).filter(([, e]) => !kinds.has(e.k) || (e.c && !cats.has(e.c)))
    expect(bad).toEqual([])
  })

  it('a des règles qui compilent toutes', () => {
    const broken = Object.values(trackerList.domains).flatMap(e => e.r ?? [])
      .filter(([p]) => { try { new RegExp(p); return false } catch { return true } })
    expect(broken).toEqual([])
  })
})
