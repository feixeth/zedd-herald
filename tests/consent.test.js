// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { detectConsentClick, decisionFromText } from '../src/content/consent.js'
import { createPageState, recordRequest, recordResponseHeaders, recordConsent, watchInteraction } from '../src/core/analyzer.js'
import { explainScore, consentSummary } from '../src/core/explain.js'
import { describeConsent } from '../src/core/consent-text.js'
import { snapshot, mergeVisit, summarize, toCsv, parseImport, toJsonExport } from '../src/core/journal.js'
import { toMarkdown } from '../src/core/export.js'

// ─── Faux éléments DOM : juste ce que lit consent.js ─────────────────────────
function el(tag, { id = '', cls = '', text = '', attrs = {} } = {}) {
  const all = { id, class: cls, ...attrs }
  return {
    nodeType: 1, tagName: tag.toUpperCase(), id, innerText: text,
    getAttribute: name => all[name] ?? null,
    matches(selector) {
      return selector.split(',').map(s => s.trim()).some(s => {
        if (s.startsWith('#')) return s.slice(1) === id
        if (s.startsWith('.')) return cls.split(/\s+/).includes(s.slice(1))
        const attr = s.match(/^(\w*)\[([\w-]+)(?:="([^"]*)")?\]$/)
        if (attr) return (!attr[1] || attr[1] === tag) && (attr[3] === undefined ? attr[2] in all : all[attr[2]] === attr[3])
        return s === tag
      })
    }
  }
}
const path = (...els) => [...els, { nodeType: 9 }]

describe('détection du choix dans le bandeau', () => {
  it('reconnaît les boutons des outils courants, même cliqués sur un élément enfant', () => {
    expect(detectConsentClick(path(el('button', { id: 'didomi-notice-disagree-button' })))).toEqual({ decision: 'refuse', cmp: 'Didomi' })
    expect(detectConsentClick(path(el('span', { text: 'Tout accepter' }), el('button', { id: 'onetrust-accept-btn-handler' }))))
      .toEqual({ decision: 'accept', cmp: 'OneTrust' })
    expect(detectConsentClick(path(el('button', { attrs: { 'data-testid': 'uc-deny-all-button' } })))).toEqual({ decision: 'refuse', cmp: 'Usercentrics' })
  })

  it('lit le libellé du bouton dans un bandeau inconnu', () => {
    const banner = el('div', { id: 'cookie-banner' })
    expect(detectConsentClick(path(el('button', { text: 'Continuer sans accepter →' }), banner))).toEqual({ decision: 'refuse', cmp: null })
    expect(detectConsentClick(path(el('button', { text: '  Tout  refuser ' }), banner))).toEqual({ decision: 'refuse', cmp: null })
    expect(detectConsentClick(path(el('a', { text: 'J’accepte' }), el('section', { cls: 'gdpr-popup' })))).toEqual({ decision: 'accept', cmp: null })
  })

  it('ignore un bouton « Accepter » hors bandeau (formulaire, CGV…)', () => {
    expect(detectConsentClick(path(el('button', { text: 'Accepter' }), el('form', { id: 'checkout' })))).toBeNull()
    expect(detectConsentClick(path(el('div', { text: 'Refuser' }), el('div', { id: 'cookies' })))).toBeNull()
  })

  it('classe les « nécessaires uniquement » comme un refus', () => {
    for (const s of ['Refuser', 'Tout refuser', 'Je refuse', 'Continuer sans accepter', 'Accepter uniquement les cookies nécessaires',
      'Reject all', 'Decline', 'Only necessary cookies', 'Necessary only', 'Alle ablehnen', 'Rechazar todo']) {
      expect(decisionFromText(s), s).toBe('refuse')
    }
    for (const s of ['Accepter', 'Tout accepter', 'J\'accepte', 'Accepter et fermer', 'Accept all', 'Allow all cookies', 'I agree', 'OK', 'Alle akzeptieren']) {
      expect(decisionFromText(s), s).toBe('accept')
    }
    for (const s of ['Paramétrer', 'Personnaliser', 'En savoir plus', 'Enregistrer mes choix', '', 'Accepter les conditions générales de vente et poursuivre ma commande']) {
      expect(decisionFromText(s), s).toBeNull()
    }
  })
})

const LIST = {
  meta: { version: 'test' },
  entities: ['Google'],
  entityOf: {},
  domains: {
    'doubleclick.net': { k: 'tracker', c: 'advertising_major', o: 0 },
    'criteo.com': { k: 'tracker', c: 'advertising' },
    'matomo.cloud': { k: 'tracker', c: 'analytics' },
    'fp-a.com': { k: 'fingerprinter' },
    'didomi.io': { k: 'cmp' }
  },
  cnames: {},
  reputation: {}
}
const T0 = 1_000_000
function live() {
  const s = createPageState('https://www.exemple.fr/', LIST)
  watchInteraction(s)
  return s
}

describe('refus ignoré', () => {
  it('pénalise un tracker publicitaire contacté après le refus, pas avant', () => {
    const s = live()
    recordRequest(s, 'https://sdk.didomi.io/x.js', LIST, T0)
    recordRequest(s, 'https://ad.doubleclick.net/a', LIST, T0 + 10)
    expect(recordConsent(s, 'refuse', T0 + 100, 'Didomi')).toBe(true)
    expect(s.breakdown.consent).toBe(0)
    expect(recordRequest(s, 'https://static.criteo.com/c.js', LIST, T0 + 200)).toBe(true)
    expect(s.breakdown.consent).toBe(15)
    expect(s.requests.trackers.find(t => t.domain === 'criteo.com').afterRefusal).toBe(true)
    expect(s.requests.trackers.find(t => t.domain === 'doubleclick.net').afterRefusal).toBeUndefined()
  })

  it('compte un tracker déjà chargé qui recontacte après le refus', () => {
    const s = live()
    recordRequest(s, 'https://ad.doubleclick.net/a', LIST, T0)
    recordConsent(s, 'refuse', T0 + 100)
    expect(recordRequest(s, 'https://ad.doubleclick.net/b', LIST, T0 + 50)).toBe(false) // avant le refus
    expect(recordRequest(s, 'https://ad.doubleclick.net/c', LIST, T0 + 150)).toBe(true)
    expect(s.score).toBe(100 - 20 - 15)
  })

  it('signale sans pénaliser la mesure d’audience, l’anti-fraude et les cookies', () => {
    const s = live()
    recordConsent(s, 'refuse', T0)
    recordRequest(s, 'https://x.matomo.cloud/m.php', LIST, T0 + 1)
    recordRequest(s, 'https://fp-a.com/fp.js', LIST, T0 + 2)
    recordResponseHeaders(s, 'https://x.matomo.cloud/m.php', [{ name: 'Set-Cookie', value: 'a=1' }], T0 + 3)
    expect(s.breakdown.consent).toBe(0)
    const l = explainScore(s).find(x => x.key === 'consent')
    expect(l.points).toBe(0)
    expect(l.items.map(i => [i.domain, i.points, !!i.uncounted])).toEqual([['matomo.cloud', 0, true], ['fp-a.com', 0, true]])
    expect(consentSummary(s)).toMatchObject({ decision: 'refuse', ignored: 0, contacted: 2, cookies: 1 })
  })

  it('n’a plus d’effet après un changement d’avis (acceptation)', () => {
    const s = live()
    recordConsent(s, 'refuse', T0)
    expect(recordConsent(s, 'refuse', T0 + 5)).toBe(false) // même choix : première heure gardée
    expect(recordConsent(s, 'accept', T0 + 10)).toBe(true)
    recordRequest(s, 'https://static.criteo.com/c.js', LIST, T0 + 20)
    expect(s.breakdown.consent).toBe(0)
    expect(explainScore(s).some(l => l.key === 'consent')).toBe(false)
  })

  it('refuse un choix inconnu ou sans heure', () => {
    const s = live()
    expect(recordConsent(s, 'maybe', T0)).toBe(false)
    expect(recordConsent(s, 'refuse', NaN)).toBe(false)
    expect(s.consent).toBeNull()
  })

  it('porte la pénalité sur le premier tracker pénalisé, dans la somme du score', () => {
    const s = live()
    recordConsent(s, 'refuse', T0)
    recordRequest(s, 'https://static.criteo.com/c.js', LIST, T0 + 2)
    recordRequest(s, 'https://ad.doubleclick.net/a', LIST, T0 + 1)
    const lines = explainScore(s)
    expect(lines.reduce((a, l) => a + l.points, 0)).toBe(100 - s.score)
    const l = lines.find(x => x.key === 'consent')
    expect(l.items.map(i => [i.domain, i.points])).toEqual([['doubleclick.net', 15], ['criteo.com', 0]])
  })
})

const messages = JSON.parse(readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../_locales/fr/messages.json'), 'utf8'))
const t = (key, ...subs) => (messages[key]?.message ?? `!${key}`).replace(/\$(\d)/g, (_, n) => String(subs[n - 1]))
const i18n = { t, tn: (key, n, ...subs) => t(`${key}_${n === 1 ? 'one' : 'other'}`, n, ...subs), pick: x => x, formatDate: () => 'date', formatTime: () => '14:02' }

describe('texte du consentement', () => {
  it('décrit chaque cas sans clé manquante', () => {
    const s = live()
    recordRequest(s, 'https://sdk.didomi.io/x.js', LIST, T0)
    expect(describeConsent(s, i18n)).toMatchObject({ tone: 'tip' })
    expect(describeConsent(s, i18n, { live: false })).toBeNull()
    recordConsent(s, 'refuse', T0 + 1, 'Didomi')
    expect(describeConsent(s, i18n)).toMatchObject({ tone: 'ok', body: ['Aucun tracker contacté depuis votre refus de 14:02.', 'Bandeau : Didomi.'] })
    recordRequest(s, 'https://static.criteo.com/c.js', LIST, T0 + 2)
    const bad = describeConsent(s, i18n)
    expect(bad.tone).toBe('bad')
    expect(bad.body[0]).toBe('1 tracker contacté après votre refus de 14:02.')
    expect(JSON.stringify(bad)).not.toContain('!')
    const md = toMarkdown(s, i18n, { version: '1.6.0', at: 0 })
    expect(md).toContain('## Consentement')
    expect(md).toContain('après refus')
    expect(md).not.toContain('!')
  })
})

describe('journal et refus', () => {
  it('note le refus et le refus ignoré, et les relit à l’import', () => {
    const s = live()
    recordConsent(s, 'refuse', T0)
    expect(snapshot(s)).toMatchObject({ d: 1 })
    expect(snapshot(s).r).toBeUndefined()
    recordRequest(s, 'https://static.criteo.com/c.js', LIST, T0 + 1)
    const day = mergeVisit({}, 'exemple.fr', snapshot(s), T0, 1)
    expect(day['exemple.fr']).toMatchObject({ d: 1, r: 1 })
    const other = mergeVisit({}, 'propre.fr', { s: 95, a: [], c: {}, d: 1 }, T0, 1)
    const days = { '2026-12-10': { ...day, ...other, 'neutre.fr': { n: 1, s: 90, m: 90, t: 0, a: [], c: {} } } }
    const sum = summarize(days, '2026-12-01', '2026-12-10')
    expect(sum.refusedSites).toBe(2)
    expect(sum.shares.refusalIgnored).toBe(0.5)
    expect(toCsv(days).split('\r\n')[0]).toContain('refused,refusal_ignored')
    expect(parseImport(toJsonExport(days, 0))['2026-12-10']['exemple.fr']).toMatchObject({ d: 1, r: 1 })
    expect(summarize({ '2026-12-10': { 'neutre.fr': { n: 1, s: 90, a: [], c: {} } } }, '2026-12-01', '2026-12-10').shares.refusalIgnored).toBeNull()
  })
})
