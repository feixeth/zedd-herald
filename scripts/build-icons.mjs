// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Icônes de l'extension à partir du Z de ZEDD (src/brand.js) : tuile sombre
// arrondie, Z clair, barre bleue. 16/32/48 : la tuile remplit l'icône (barre
// d'outils) ; 128 : dessin de 96 px avec 16 px de marge (consigne des stores).
// Écrit icons/icon_*.png et icons/icon.svg.  npm run icons

import { writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'
import { Z_MARK } from '../src/brand.js'
import { chromePath } from '../tests/e2e/harness.mjs'

const ICONS = resolve(dirname(fileURLToPath(import.meta.url)), '../icons')
const TILE = '#0f172a'
const BODY = '#f8fafc'
const ACCENT = '#60a5fa'

// Tuile carrée de 100 unités ; le Z (49,5 × 67) occupe `zh` % de la hauteur,
// davantage en petite taille pour rester lisible.
function tileSvg(size, inset = 0, zh = 64) {
  const zw = zh * 49.5 / 67
  const x = (100 - zw) / 2, y = (100 - zh) / 2
  const k = zh / 67
  const tr = `translate(${x.toFixed(2)} ${(y - 0.9 * k).toFixed(2)}) scale(${k.toFixed(4)})`
  const s = 100 - 2 * inset
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">` +
    `<g transform="translate(${inset} ${inset}) scale(${s / 100})">` +
    `<rect width="100" height="100" rx="22" fill="${TILE}"/>` +
    `<g transform="${tr}">${Z_MARK.accent.map(d => `<path fill="${ACCENT}" d="${d}"/>`).join('')}${Z_MARK.body.map(d => `<path fill="${BODY}" d="${d}"/>`).join('')}</g>` +
    '</g></svg>'
}

writeFileSync(resolve(ICONS, 'icon.svg'), tileSvg(128) + '\n')

const browser = await puppeteer.launch({ executablePath: chromePath(), headless: true })
try {
  const page = await browser.newPage()
  for (const [size, inset, zh] of [[16, 0, 76], [32, 0, 70], [48, 0, 70], [128, 12.5, 64]]) {
    await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 })
    await page.setContent(`<!doctype html><body style="margin:0;background:transparent">${tileSvg(size, inset, zh)}</body>`)
    writeFileSync(resolve(ICONS, `icon_${size}.png`), await page.screenshot({ type: 'png', omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } }))
  }
  console.log(`✓ ${ICONS}`)
} finally {
  await browser.close()
}
