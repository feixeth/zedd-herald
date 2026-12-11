// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { resolve, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const load = lang => JSON.parse(readFileSync(resolve(ROOT, `_locales/${lang}/messages.json`), 'utf8'))
const fr = load('fr')
const en = load('en')
const placeholders = m => [...m.matchAll(/\$(\d)/g)].map(x => x[1]).sort().join(',')

function sources(dir) {
  return readdirSync(dir).flatMap(name => {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) return sources(p)
    return /\.(vue|js)$/.test(name) ? [readFileSync(p, 'utf8')] : []
  })
}

describe('traductions', () => {
  it('ont les mêmes clés en français et en anglais', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(fr).sort())
  })

  it('ont les mêmes valeurs à insérer ($1, $2…) dans les deux langues', () => {
    for (const key of Object.keys(fr)) {
      expect(placeholders(en[key].message), key).toBe(placeholders(fr[key].message))
    }
  })

  it('couvrent toutes les clés utilisées dans le code', () => {
    const code = sources(resolve(ROOT, 'src')).join('\n')
    const used = new Set([...code.matchAll(/\bt\(\s*'([a-zA-Z0-9_]+)'/g)].map(m => m[1]))
    for (const m of code.matchAll(/\btn\(\s*'([a-zA-Z0-9_]+)'/g)) used.add(`${m[1]}_one`).add(`${m[1]}_other`)
    // Clés construites dynamiquement (line_${key}, info_${key}…).
    const lines = ['reputation', 'consent', 'https', 'fingerprinting', 'advMajor', 'advertising', 'social', 'analytics', 'marketing', 'other', 'tagManagers', 'cookies']
    for (const k of lines) used.add(`line_${k}`).add(`info_${k}`)
    for (const k of ['advertising_major', 'advertising', 'social', 'analytics', 'marketing']) used.add(`chip_${k}`)
    for (const k of ['canvas', 'webgl', 'audio', 'fonts']) used.add(`behavior_${k}`)
    expect(used.size).toBeGreaterThan(50)
    expect([...used].filter(k => !fr[k])).toEqual([])
  })

  it('traduisent le nom et la description de l’extension', () => {
    for (const target of ['chrome', 'firefox']) {
      const m = JSON.parse(readFileSync(resolve(ROOT, `manifest.${target}.json`), 'utf8'))
      expect(m.default_locale).toBe('en')
      for (const field of [m.name, m.description]) {
        const key = field.match(/^__MSG_(\w+)__$/)?.[1]
        expect(fr[key] && en[key], field).toBeTruthy()
      }
    }
  })
})
