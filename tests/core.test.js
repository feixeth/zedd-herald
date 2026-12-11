// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

import { describe, it, expect } from 'vitest'
import { getRootDomain, extractHostname, isAnalyzableUrl, hostnameSuffixes } from '../src/core/domain.js'
import { classifyRequest } from '../src/core/classify.js'
import trackerList from '../src/lists/trackers.json'
import { detectSst } from '../src/core/sst.js'
import { scoreLabel, scoreColor, degressive, groupTrackers, NEUTRAL_COLOR } from '../src/core/rules.js'

describe('domain', () => {
  it('extrait le domaine enregistrable (Public Suffix List)', () => {
    expect(getRootDomain('www.exemple.fr')).toBe('exemple.fr')
    expect(getRootDomain('a.b.exemple.fr')).toBe('exemple.fr')
    expect(getRootDomain('shop.exemple.co.uk')).toBe('exemple.co.uk')
    expect(getRootDomain('www.service-public.gouv.fr')).toBe('service-public.gouv.fr')
    expect(getRootDomain('boutique.myshopify.com')).toBe('boutique.myshopify.com')
    expect(getRootDomain('feixeth.github.io')).toBe('feixeth.github.io')
    expect(getRootDomain('cdn.shopify.com')).toBe('shopify.com')
    expect(getRootDomain('localhost')).toBe('localhost')
    expect(getRootDomain('192.168.1.10')).toBe('192.168.1.10')
    expect(getRootDomain(null)).toBeNull()
  })

  it('liste les suffixes d’un hostname', () => {
    expect(hostnameSuffixes('a.b.c.fr')).toEqual(['a.b.c.fr', 'b.c.fr', 'c.fr', 'fr'])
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

describe('classifyRequest', () => {
  const list = {
    entities: ['Ads Inc'],
    domains: {
      'ads.com': { k: 'tracker', c: 'advertising', o: 0, r: [['ads\\.com/widget', 'i']] },
      'pixel.cdn.com': { k: 'tracker', c: 'analytics' },
      'cdn.com': { k: 'cdn' },
      'cmp.io': { k: 'cmp' }
    }
  }
  const cls = url => classifyRequest(new URL(url).hostname, url, list)

  it('préfère l’entrée la plus spécifique', () => {
    expect(cls('https://pixel.cdn.com/p.gif')).toEqual({ type: 'tracker', category: 'analytics', owner: null })
    expect(cls('https://static.cdn.com/a.js').type).toBe('cdn')
  })

  it('remonte aux domaines parents et applique les règles neutres', () => {
    expect(cls('https://x.ads.com/t.js')).toEqual({ type: 'tracker', category: 'advertising', owner: 'Ads Inc' })
    expect(cls('https://x.ads.com/widget/embed.js').type).toBe('cdn')
    expect(cls('https://sdk.cmp.io/x.js').type).toBe('cmp')
  })

  it('renvoie unknown sinon', () => {
    expect(cls('https://rien.org/').type).toBe('unknown')
  })

  it('applique les règles quel que soit le port explicite', () => {
    expect(cls('https://x.ads.com:8443/widget/embed.js').type).toBe('cdn')
    expect(cls('http://x.ads.com:80/t.js').type).toBe('tracker')
  })

  it('reconnaît fbevents.js de Facebook comme tracker, même avec un port', () => {
    const real = url => classifyRequest(new URL(url).hostname, url, trackerList)
    expect(real('https://connect.facebook.net/en_US/fbevents.js').type).toBe('tracker')
    expect(real('http://connect.facebook.net:8776/en_US/fbevents.js').type).toBe('tracker')
    expect(real('https://connect.facebook.net/image.png').type).toBe('cdn')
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
