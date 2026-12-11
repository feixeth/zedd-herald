// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// La page Méthodologie doit dire exactement ce que le code calcule.

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PENALTIES, LEVELS } from '../src/core/rules.js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const html = readFileSync(resolve(ROOT, 'docs/methodologie.html'), 'utf8')
const cell = (attr, key) => html.match(new RegExp(`data-${attr}="${key}">([^<]+)<`))?.[1]
const numbers = text => (text.match(/\d+/g) ?? []).map(Number)

describe('page Méthodologie', () => {
  it('donne chaque pénalité du code, dégressivité comprise', () => {
    for (const [key, rule] of Object.entries(PENALTIES)) {
      const text = cell('penalty', key)
      expect(text, key).toBeDefined()
      if (typeof rule === 'number') {
        expect(numbers(text), key).toEqual([rule])
      } else {
        expect(numbers(text), key).toEqual([...rule.steps, rule.rest])
        expect(numbers(cell('max', key)), key).toEqual([rule.max])
      }
    }
  })

  it('donne les seuils des niveaux', () => {
    LEVELS.forEach((level, i) => {
      const top = i === 0 ? 100 : LEVELS[i - 1].min - 1
      expect(numbers(cell('level', level.label)), level.label).toEqual([level.min, top])
    })
  })

  it('est publiée avec l’extension, comme la politique de confidentialité', () => {
    const vite = readFileSync(resolve(ROOT, 'vite.config.js'), 'utf8')
    expect(vite).toMatch(/cpSync\(resolve\(__dirname, 'docs'\)/)
  })
})
