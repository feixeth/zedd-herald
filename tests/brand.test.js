// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Z_MARK, ZEDD_LOGO, brandSvg } from '../src/brand.js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

describe('logo ZEDD', () => {
  it('le Z de l’extension est celui du logo complet', () => {
    for (const d of Z_MARK.accent) expect(ZEDD_LOGO.accent).toContain(d)
    for (const d of Z_MARK.body) expect(ZEDD_LOGO.body).toContain(d)
  })

  it('produit un SVG autonome aux bonnes proportions', () => {
    const svg = brandSvg(ZEDD_LOGO, { accent: '#2563eb', body: '#334155', height: 14, title: 'ZEDD' })
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)
    expect(svg).toContain('width="48.06" height="14"')
    expect(svg).toContain('aria-label="ZEDD"')
    expect(svg.match(/<path /g)).toHaveLength(ZEDD_LOGO.accent.length + ZEDD_LOGO.body.length)
    expect(brandSvg(Z_MARK, { accent: '#fff', body: '#000' })).toContain('aria-hidden="true"')
  })

  it('les icônes déclarées par les manifestes existent', () => {
    for (const f of ['manifest.chrome.json', 'manifest.firefox.json']) {
      const m = JSON.parse(readFileSync(resolve(ROOT, f), 'utf8'))
      const paths = [...Object.values(m.icons), ...Object.values(m.action.default_icon)]
      for (const p of paths) expect(existsSync(resolve(ROOT, p)), p).toBe(true)
      expect(Object.keys(m.icons)).toEqual(['16', '32', '48', '128'])
    }
  })
})
