// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Capture des sites de référence pour le banc de régression.
//
//   npm run capture                       # tous les sites de scripts/capture/sites.json
//   npm run capture -- kiabi.com amazon.fr # seulement ceux-là
//
// Chrome for Testing requis (le Chrome « grand public » refuse --load-extension) :
//   npx @puppeteer/browsers install chrome@stable   puis CHROME_PATH=… si besoin.
//
// Chaque site est ouvert à froid (profil vierge), sans interaction ni consentement,
// puis observé SETTLE_MS millisecondes. Seules les URL et la présence d'un
// Set-Cookie sont enregistrées.

import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs'
import { resolve, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'
import { setTimeout as sleep } from 'node:timers/promises'
import puppeteer from 'puppeteer-core'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '../..')
const OUT = resolve(ROOT, 'tests/fixtures/sites')
const SETTLE_MS = 12000
const MAX_URL = 400

function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH
  const base = join(homedir(), '.cache/puppeteer/chrome')
  if (existsSync(base)) {
    for (const v of readdirSync(base).sort().reverse()) {
      for (const p of [
        'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
        'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
        'chrome-linux64/chrome', 'chrome-win64/chrome.exe'
      ]) if (existsSync(join(base, v, p))) return join(base, v, p)
    }
  }
  throw new Error('Chrome for Testing introuvable : définir CHROME_PATH')
}

const sites = JSON.parse(readFileSync(join(HERE, 'sites.json'), 'utf8'))
const only = process.argv.slice(2)
const todo = only.length ? sites.filter(s => only.includes(s.id)) : sites

const executablePath = findChrome()
const recorder = join(HERE, 'recorder')

for (const site of todo) {
  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    args: [`--disable-extensions-except=${recorder}`, `--load-extension=${recorder}`, '--no-first-run', '--lang=fr-FR'],
    defaultViewport: { width: 1366, height: 900 }
  })
  try {
    const swTarget = await browser.waitForTarget(t => t.type() === 'service_worker', { timeout: 10000 })
    const worker = await swTarget.worker()
    const page = await browser.newPage()
    await page.setExtraHTTPHeaders({ 'Accept-Language': 'fr-FR,fr;q=0.9' })
    let status = null
    try {
      const res = await page.goto(site.url, { waitUntil: 'domcontentloaded', timeout: 45000 })
      status = res?.status() ?? null
    } catch (e) {
      console.warn(`! ${site.id} : ${e.message}`)
    }
    await sleep(SETTLE_MS)
    const finalUrl = page.url()
    const title = await page.title().catch(() => '')
    const tabId = await worker.evaluate(async () => {
      const tabs = await chrome.tabs.query({})
      return tabs.find(t => /^https?:/.test(t.url ?? ''))?.id
    })
    const raw = await worker.evaluate(id => globalThis.dump(id), tabId)
    const requests = raw.map(r => ({
      url: r.url.length > MAX_URL ? r.url.slice(0, MAX_URL) : r.url,
      type: r.type,
      ...(r.setCookie && { setCookie: true })
    }))
    if (!status || status >= 400) {
      // Page d'erreur ou de protection anti-bot : on n'enregistre rien. Ces sites se
      // mesurent avec un HAR exporté depuis un vrai navigateur (npm run capture:har).
      console.warn(`✗ ${site.id.padEnd(22)} ${status} « ${title.slice(0, 40)} » : ignoré`)
      continue
    }
    const fixture = {
      id: site.id,
      url: site.url,
      finalUrl,
      status,
      title,
      capturedAt: new Date().toISOString().slice(0, 10),
      browser: (await browser.version()),
      protocol: `profil vierge, sans interaction ni consentement, ${SETTLE_MS / 1000} s après DOMContentLoaded`,
      requests
    }
    writeFileSync(join(OUT, `${site.id}.json`), JSON.stringify(fixture, null, 1) + '\n')
    console.log(`✓ ${site.id.padEnd(22)} ${String(status).padEnd(4)} ${requests.length} requêtes  « ${title.slice(0, 50)} »`)
  } finally {
    await browser.close()
  }
}
