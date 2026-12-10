// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import trackerList from '../src/lists/trackers.json'
import { analyzeCapture } from '../src/core/replay.js'
import { toMarkdown } from '../src/core/export.js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const messages = JSON.parse(readFileSync(resolve(ROOT, '_locales/fr/messages.json'), 'utf8'))
const i18n = {
  t: (key, ...subs) => (messages[key]?.message ?? `!${key}`).replace(/\$(\d)/g, (_, n) => String(subs[n - 1])),
  pick: text => (typeof text === 'string' ? text : text?.fr ?? ''),
  formatDate: () => '10 décembre 2026'
}
const fixture = id => JSON.parse(readFileSync(resolve(ROOT, `tests/fixtures/sites/${id}.json`), 'utf8'))

describe('export Markdown', () => {
  it('détaille les points perdus par domaine, sans clé non traduite', () => {
    const f = fixture('king-jouet.com')
    const state = analyzeCapture(f, trackerList)
    const md = toMarkdown(state, i18n, { version: '1.4.0', at: 0, url: f.finalUrl })
    expect(md).not.toMatch(/!\w+/)
    expect(md).toContain('# Rapport de confidentialité : king-jouet.com')
    expect(md).toContain(`**Score : ${state.score}/100 (${state.label})**`)
    expect(md).toMatch(/\| Fingerprinting \| −25 \| datadome\.co −25 \(DataDome\)/)
    expect(md).toContain('ZeddHerald v1.4.0')
  })

  it('cite la raison de réputation et reste lisible sans tracker', () => {
    const state = analyzeCapture({ finalUrl: 'https://www.amazon.fr/', requests: [] }, trackerList)
    const md = toMarkdown(state, i18n, { version: '1.4.0', at: 0 })
    expect(md).toContain('| Réputation (first-party) | −15 | Amazon collecte massivement')
  })

  it('échappe les caractères Markdown des domaines', () => {
    const state = analyzeCapture({ finalUrl: 'https://exemple.fr/', requests: [{ url: 'https://un_domaine*bizarre.example/x' }] }, trackerList)
    const md = toMarkdown(state, i18n, { version: '1.4.0', at: 0 })
    expect(md).toContain('un\\_domaine\\*bizarre.example')
  })
})
