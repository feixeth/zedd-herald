// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { scriptFromStack, isCanvasFingerprint, BEHAVIOR_EVENT, BEHAVIOR_KINDS } from '../src/content/behavior-core.js'
import { createPageState, recordRequest, recordBehavior, BEHAVIOR_KINDS as STATE_KINDS } from '../src/core/analyzer.js'
import { explainScore } from '../src/core/explain.js'
import { cnameTarget } from '../src/core/classify.js'
import { snapshot } from '../src/core/journal.js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

describe('observateur de comportement', () => {
  it('retrouve le script appelant dans une pile Chrome ou Firefox', () => {
    const chrome = `Error
    at report (chrome-extension://abc/content/behavior.js:1:200)
    at Object.apply (chrome-extension://abc/content/behavior.js:1:900)
    at fp (https://static.criteo.net/js/ld/publishertag.js:2:3456)
    at https://www.site.fr/app.js:10:5`
    expect(scriptFromStack(chrome)).toBe('https://static.criteo.net/js/ld/publishertag.js')
    const firefox = `report@moz-extension://uuid/content/behavior.js:1:200
apply@moz-extension://uuid/content/behavior.js:1:900
fp@https://cdn.fpjs.io/v3/agent.js?x=1:1:99
@https://www.site.fr/:12:3`
    expect(scriptFromStack(firefox)).toBe('https://cdn.fpjs.io/v3/agent.js?x=1')
    expect(scriptFromStack('Error\n    at eval (eval at <anonymous>)')).toBe('')
    expect(scriptFromStack(undefined)).toBe('')
  })

  it('ne prend pour empreinte canvas qu’un texte dessiné puis relu, sur une surface suffisante', () => {
    expect(isCanvasFingerprint({ hadText: true, width: 240, height: 60 })).toBe(true)
    expect(isCanvasFingerprint({ hadText: false, width: 240, height: 60 })).toBe(false) // export d'image, graphique
    expect(isCanvasFingerprint({ hadText: true, width: 8, height: 8 })).toBe(false)
  })

  it('partage le même nom d’événement et les mêmes techniques avec le script isolé', () => {
    const isolated = readFileSync(resolve(ROOT, 'src/content/interaction.js'), 'utf8')
    expect(isolated).toContain(`const BEHAVIOR_EVENT = '${BEHAVIOR_EVENT}'`)
    expect(isolated).toContain(`const BEHAVIOR_KINDS = ${JSON.stringify(BEHAVIOR_KINDS).replace(/"/g, "'").replace(/,/g, ', ')}`)
    expect(STATE_KINDS).toEqual(BEHAVIOR_KINDS)
  })

  it('appelle les fonctions d’origine sans changer leur résultat ni leur apparence', () => {
    const code = readFileSync(resolve(ROOT, 'src/content/behavior.js'), 'utf8')
    expect(code).toContain('Reflect.apply(target, self, args)')
    expect(code).toContain('new Proxy(')
  })
})

const LIST = {
  meta: { version: 'test' },
  entities: ['Google', 'Cloudflare'],
  entityOf: {},
  domains: {
    'criteo.net': { k: 'tracker', c: 'advertising' },
    'fpjs.io': { k: 'fingerprinter' },
    'cloudflare.com': { k: 'cdn', o: 1 },
    'gstatic.com': { k: 'cdn', o: 0 }
  },
  cnames: {},
  reputation: {}
}
const page = () => createPageState('https://www.site.fr/', LIST)

describe('empreinte observée', () => {
  it('pénalise une empreinte prise par un tracker, une fois, avec la technique', () => {
    const s = page()
    expect(s.score).toBe(100)
    expect(recordBehavior(s, 'canvas', 'https://static.criteo.net/x.js', LIST, 'https://www.site.fr/', 1)).toBe(true)
    expect(s.breakdown.fingerprinting).toBe(25)
    expect(recordBehavior(s, 'webgl', 'https://static.criteo.net/x.js', LIST, 'https://www.site.fr/', 2)).toBe(true)
    expect(recordBehavior(s, 'webgl', 'https://static.criteo.net/y.js', LIST, 'https://www.site.fr/', 3)).toBe(false)
    const l = explainScore(s).find(x => x.key === 'fingerprinting')
    expect(l.items).toEqual([expect.objectContaining({ domain: 'criteo.net', points: 25, observed: ['canvas', 'webgl'] })])
  })

  it('rattache l’observation à un fingerprinter déjà listé, sans double pénalité', () => {
    const s = page()
    recordRequest(s, 'https://cdn.fpjs.io/agent.js', LIST, 1)
    recordBehavior(s, 'audio', 'https://cdn.fpjs.io/agent.js', LIST, '', 2)
    const l = explainScore(s).find(x => x.key === 'fingerprinting')
    expect(l.points).toBe(25)
    expect(l.items.map(i => [i.domain, i.points, i.observed])).toEqual([['fpjs.io', 25, ['audio']]])
  })

  it('compte le script du site lui-même', () => {
    const s = page()
    recordBehavior(s, 'fonts', 'https://www.site.fr/app.js', LIST, 'https://www.site.fr/page', 1)
    expect(s.observed[0]).toMatchObject({ domain: 'site.fr', firstParty: true })
    expect(s.breakdown.fingerprinting).toBe(25)
    expect(explainScore(s).find(x => x.key === 'fingerprinting').items[0].firstParty).toBe(true)
  })

  it('n’attribue pas au site un appel sans script identifié, mais attribue un cadre tiers', () => {
    const s = page()
    recordBehavior(s, 'canvas', '', LIST, 'https://www.site.fr/', 1)
    expect(s.observed[0]).toMatchObject({ domain: 'site.fr', unattributed: true, neutral: true })
    expect(s.breakdown.fingerprinting).toBe(0)
    expect(explainScore(s).find(x => x.key === 'fingerprinting').items[0]).toMatchObject({ unattributed: true, points: 0, uncounted: true })
    recordBehavior(s, 'canvas', 'https://www.site.fr/app.js', LIST, 'https://www.site.fr/', 2)
    expect(s.observed.map(o => !!o.unattributed)).toEqual([true, false])
    expect(s.breakdown.fingerprinting).toBe(25)
    const t = page()
    recordBehavior(t, 'audio', '', LIST, 'https://ads.criteo.net/frame.html', 1)
    expect(t.observed[0]).toMatchObject({ domain: 'criteo.net' })
    expect(t.breakdown.fingerprinting).toBe(25)
  })

  it('signale sans pénaliser un service neutre (captcha, anti-robot)', () => {
    const s = page()
    recordBehavior(s, 'canvas', 'https://challenges.cloudflare.com/turnstile/v0/api.js', LIST, '', 1)
    expect(s.breakdown.fingerprinting).toBe(0)
    const item = explainScore(s).find(x => x.key === 'fingerprinting').items[0]
    expect(item).toMatchObject({ domain: 'cloudflare.com', points: 0, uncounted: true, securityProbable: true })
    expect(snapshot(s).f).toBeUndefined()
  })

  it('note l’empreinte et son auteur dans le journal', () => {
    const s = page()
    recordBehavior(s, 'canvas', 'https://static.criteo.net/x.js', LIST, '', 1)
    recordBehavior(s, 'fonts', 'https://www.site.fr/app.js', LIST, '', 2)
    expect(snapshot(s)).toMatchObject({ f: 1, a: ['criteo.net'] })
  })

  it('refuse une technique inconnue ou une adresse illisible', () => {
    const s = page()
    expect(recordBehavior(s, 'battery', 'https://x.fr/a.js', LIST, '', 1)).toBe(false)
    expect(recordBehavior(s, 'canvas', '', LIST, 'about:blank', 1)).toBe(false)
    expect(s.observed).toEqual([])
  })
})

describe('CNAME résolus pendant la navigation (Firefox)', () => {
  it('complètent la liste statique sans la remplacer', () => {
    const dynamicCnames = new Map([['m.site.fr', 'abc.criteo.net']])
    const list = { ...LIST, cnames: { 'a.site.fr': 'x.fpjs.io' }, dynamicCnames }
    expect(cnameTarget('a.site.fr', list)).toBe('x.fpjs.io')
    expect(cnameTarget('m.site.fr', list)).toBe('abc.criteo.net')
    expect(cnameTarget('z.site.fr', list)).toBeNull()
    const s = createPageState('https://www.site.fr/', list)
    recordRequest(s, 'https://m.site.fr/collect', list, 1)
    expect(s.cname).toBe('criteo.net')
    expect(s.requests.trackers[0]).toMatchObject({ domain: 'criteo.net', via: 'cname' })
  })
})
