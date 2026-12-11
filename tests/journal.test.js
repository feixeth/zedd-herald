// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import trackerList from '../src/lists/trackers.json'
import { analyzeCapture } from '../src/core/replay.js'
import {
  dayKey, shiftDay, snapshot, mergeVisit, staleKeys, daysFromStorage, summarize,
  toCsv, toJsonExport, parseImport, mergeImport,
  DEFAULT_SETTINGS, isRecorded, isPaused, pauseEnd, normalizeExcluded, removeDomain, newActors
} from '../src/core/journal.js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const site = id => analyzeCapture(JSON.parse(readFileSync(resolve(ROOT, `tests/fixtures/sites/${id}.json`), 'utf8')), trackerList)

describe('jours', () => {
  it('utilise le jour local et sait reculer', () => {
    expect(dayKey(new Date(2026, 11, 10, 23, 59).getTime())).toBe('2026-12-10')
    expect(shiftDay('2026-03-01', 1)).toBe('2026-02-28')
    expect(shiftDay('2026-01-01', 1)).toBe('2025-12-31')
  })

  it('supprime les jours au-delà de la durée de conservation', () => {
    // 90 jours jusqu'au 10 décembre inclus : du 12 septembre au 10 décembre.
    const keys = ['j:2026-09-11', 'j:2026-09-12', 'j:2026-12-10', 'settings']
    expect(staleKeys(keys, 90, '2026-12-10')).toEqual(['j:2026-09-11'])
  })
})

describe('snapshot et fusion', () => {
  it('résume une page sans URL, avec les acteurs par propriétaire', () => {
    const snap = snapshot(site('king-jouet.com'))
    expect(JSON.stringify(snap)).not.toMatch(/https?:/)
    expect(snap.s).toBe(2)
    expect(snap.a).toContain('Google Ads (Google)')
    expect(snap.a).toContain('DataDome')
    expect(snap.f).toBe(1)
    expect(snap.c.advertising_major).toBe(5)
  })

  it('compte les visites une fois et garde le pire score du jour', () => {
    let day = mergeVisit({}, 'exemple.fr', { s: 90, a: ['Google'], c: { analytics: 1 } }, 1, 1)
    day = mergeVisit(day, 'exemple.fr', { s: 70, a: ['Criteo'], c: { advertising: 1 } }, 2, 0)
    day = mergeVisit(day, 'exemple.fr', { s: 95, a: [], c: {} }, 3, 1)
    expect(day['exemple.fr']).toEqual({ n: 2, s: 95, m: 70, t: 3, a: ['Criteo', 'Google'], c: { analytics: 1, advertising: 1 } })
  })

  it('ne lit que les clés de jours du stockage', () => {
    expect(Object.keys(daysFromStorage({ settings: {}, 'j:2026-12-10': {}, 'j:pas-un-jour': {} }))).toEqual(['2026-12-10'])
  })
})

const DAYS = {
  '2026-12-01': {
    'a.fr': { n: 2, s: 40, m: 40, t: 0, a: ['Google', 'Meta'], c: { advertising_major: 2 }, b: 2 },
    'b.fr': { n: 1, s: 90, m: 90, t: 0, a: ['Google'], c: { analytics: 1 } }
  },
  '2026-12-05': {
    'a.fr': { n: 1, s: 30, m: 30, t: 0, a: ['Criteo', 'Google'], c: { advertising_major: 1, advertising: 1 }, f: 1 },
    'c.fr': { n: 3, s: 100, m: 100, t: 0, a: [], c: {} }
  }
}

describe('synthèse', () => {
  it('calcule les parts sur les sites distincts', () => {
    const s = summarize(DAYS, '2026-12-01', '2026-12-31')
    expect(s.sites).toBe(3)
    expect(s.visits).toBe(7)
    expect(s.averageScore).toBe(73) // (30 + 90 + 100) / 3
    expect(s.actors[0]).toMatchObject({ name: 'Google', sites: 2, share: 2 / 3 })
    expect(s.shares.major).toBeCloseTo(1 / 3)
    expect(s.shares.before).toBeCloseTo(1 / 3)
    expect(s.worst.map(x => x.domain)).toEqual(['a.fr'])
    expect(s.best.map(x => x.domain)).toEqual(['c.fr', 'b.fr'])
    expect(s.siteList.find(x => x.domain === 'a.fr').series.map(p => p.score)).toEqual([40, 30])
  })

  it('respecte la période', () => {
    const s = summarize(DAYS, '2026-12-02', '2026-12-31')
    expect(s.sites).toBe(2)
    expect(summarize({}, '2026-12-01', '2026-12-31').averageScore).toBeNull()
  })
})

describe('export et import', () => {
  it('produit un CSV sûr pour les tableurs', () => {
    const csv = toCsv({ '2026-12-01': { 'a.fr': { n: 1, s: 50, m: 50, t: 0, a: ['=HYPERLINK("x")', 'Acme, Inc.'], c: {} } } })
    const [header, row] = csv.trim().split('\r\n')
    expect(header.split(',')[0]).toBe('date')
    expect(row).toContain(`"'=HYPERLINK(""x"") | Acme, Inc."`)
  })

  it('relit son propre export à l’identique', () => {
    const json = JSON.parse(JSON.stringify(toJsonExport(DAYS, Date.UTC(2026, 11, 10))))
    expect(json.exportedAt).toBe('2026-12-10T00:00:00.000Z')
    expect(parseImport(json)).toEqual(DAYS)
  })

  it('refuse un fichier qui n’est pas un journal ou qui est malformé', () => {
    expect(() => parseImport({ format: 'autre' })).toThrow(/format/)
    const bad = d => () => parseImport({ format: 'zeddherald-journal', version: 1, days: d })
    expect(bad({ 'hier': {} })).toThrow()
    expect(bad({ '2026-12-01': { 'https://a.fr/page': { n: 1, s: 50 } } })).toThrow()
    expect(bad({ '2026-12-01': { 'a.fr': { n: 1, s: 150 } } })).toThrow()
  })

  it('ne garde que les champs connus', () => {
    const days = parseImport({ format: 'zeddherald-journal', version: 1, days: { '2026-12-01': { 'a.fr': { n: 1, s: 50, url: 'https://a.fr/secret', a: ['X', 42], evil: 1 } } } })
    expect(days['2026-12-01']['a.fr']).toEqual({ n: 1, s: 50, m: 50, t: 0, a: ['X'], c: {} })
  })

  it('ne double rien en réimportant le même fichier', () => {
    const changed = mergeImport(DAYS, DAYS)
    expect(changed).toEqual({})
    const more = mergeImport(DAYS, { '2026-12-05': { 'c.fr': { ...DAYS['2026-12-05']['c.fr'], n: 5 } }, '2026-12-06': { 'd.fr': { n: 1, s: 80, m: 80, t: 0, a: [], c: {} } } })
    expect(Object.keys(more).sort()).toEqual(['2026-12-05', '2026-12-06'])
    expect(more['2026-12-05']['a.fr']).toEqual(DAYS['2026-12-05']['a.fr'])
    expect(more['2026-12-05']['c.fr'].n).toBe(5)
  })
})

describe('pause, exclusion et nouveaux acteurs (v1.8)', () => {
  const base = { ...DEFAULT_SETTINGS, journal: true }

  it('ne note rien pendant une pause, ni une visite commencée pendant la pause', () => {
    const s = { ...base, pausedFrom: 1000, pausedUntil: 5000 }
    expect(isRecorded(s, 'a.fr', 500, 2000)).toBe(false) // maintenant en pause
    expect(isRecorded(s, 'a.fr', 2000, 6000)).toBe(false) // ouverte pendant la pause
    expect(isRecorded(s, 'a.fr', 500, 6000)).toBe(true) // ouverte avant, pause finie
    expect(isRecorded(s, 'a.fr', 5000, 6000)).toBe(true)
    expect(isRecorded({ ...s, journal: false }, 'a.fr', 9000, 9000)).toBe(false)
    expect(isPaused(s, 4999)).toBe(true)
    expect(isPaused({ ...s, pausedUntil: 0 }, 2000)).toBe(false)
  })

  it('calcule la fin de pause : une heure ou minuit local', () => {
    const at = new Date(2026, 11, 11, 15, 20).getTime()
    expect(pauseEnd('hour', at)).toBe(at + 3600000)
    expect(pauseEnd('day', at)).toBe(new Date(2026, 11, 12, 0, 0).getTime())
  })

  it('exclut un site et normalise la saisie', () => {
    expect(isRecorded({ ...base, excluded: ['banque.fr'] }, 'banque.fr', 1, 1)).toBe(false)
    expect(isRecorded({ ...base, excluded: ['banque.fr'] }, 'autre.fr', 1, 1)).toBe(true)
    expect(normalizeExcluded(' https://www.Banque.fr/compte?x=1 ')).toBe('banque.fr')
    expect(normalizeExcluded('sous.domaine.fr:8080')).toBe('sous.domaine.fr')
    expect(normalizeExcluded('localhost')).toBeNull()
    expect(normalizeExcluded('pas un domaine')).toBeNull()
    expect(normalizeExcluded('')).toBeNull()
  })

  it('retire un site de tous les jours, en signalant les jours devenus vides', () => {
    const days = {
      '2026-12-09': { 'banque.fr': { n: 1 }, 'a.fr': { n: 2 } },
      '2026-12-10': { 'banque.fr': { n: 3 } },
      '2026-12-11': { 'a.fr': { n: 1 } }
    }
    expect(removeDomain(days, 'banque.fr')).toEqual({ '2026-12-09': { 'a.fr': { n: 2 } }, '2026-12-10': null })
    expect(days['2026-12-10']).toEqual({ 'banque.fr': { n: 3 } }) // pas de mutation
  })

  it('trouve les acteurs vus pour la première fois dans la période', () => {
    const days = {
      '2026-11-30': { 'a.fr': { a: ['Google', 'Criteo'] } },
      '2026-12-08': { 'b.fr': { a: ['Google', 'TikTok'] }, 'c.fr': { a: ['TikTok', 'Yandex'] } },
      '2026-12-09': { 'd.fr': { a: ['Yandex', 'Criteo'] } }
    }
    expect(newActors(days, '2026-12-05', '2026-12-11')).toEqual([
      { name: 'TikTok', first: '2026-12-08', domains: ['b.fr', 'c.fr'] },
      { name: 'Yandex', first: '2026-12-08', domains: ['c.fr', 'd.fr'] }
    ])
    // Journal commencé dans la période : rien n'est « nouveau ».
    expect(newActors(days, '2026-11-30', '2026-12-11')).toEqual([])
    expect(newActors({}, '2026-12-05', '2026-12-11')).toEqual([])
  })
})
