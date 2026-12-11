// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Banc de test de bout en bout : un serveur local qui joue les sites et les
// trackers, et l'extension compilée (dist/) chargée dans un vrai Chrome ou Firefox.
//
// Navigateurs : ZH_CHROME et ZH_FIREFOX (chemins des exécutables), sinon
// Chrome for Testing du cache puppeteer et Firefox installé (macOS, Linux).

import http from 'node:http'
import { existsSync, readdirSync, cpSync, readFileSync, writeFileSync, rmSync, mkdtempSync } from 'node:fs'
import { tmpdir, homedir } from 'node:os'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'
import puppeteer from 'puppeteer-core'

export { sleep }

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
// UUID fixe de l'extension sous Firefox (adresse moz-extension:// prévisible).
const FIREFOX_UUID = '0b6a3e64-6a8d-4c2e-9a49-2f6d3c1e7a11'
const FIREFOX_ID = 'support@zedd.fr'

// ─── Serveur ──────────────────────────────────────────────────────────────────

/**
 * Serveur unique pour tous les sites du test. `routes` : { 'hôte/chemin': { body, type?, headers? } }.
 * Une requête sans route reçoit un script vide.
 */
export async function startServer(routes) {
  const server = http.createServer((req, res) => {
    const host = (req.headers.host || '').split(':')[0]
    const route = routes[`${host}${req.url}`] ?? routes[`${host}${req.url.split('?')[0]}`]
    if (!route) { res.writeHead(200, { 'content-type': 'text/javascript' }); return res.end('/* ok */') }
    res.writeHead(200, { 'content-type': route.type ?? 'text/html; charset=utf-8', ...route.headers })
    res.end(route.body)
  })
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  const port = server.address().port
  return { port, url: (host, path = '/') => `http://${host}:${port}${path}`, close: () => new Promise(r => server.close(r)) }
}

// ─── Navigateurs ──────────────────────────────────────────────────────────────

function which(cmd) {
  try { return execFileSync('which', [cmd], { encoding: 'utf8' }).trim() || null } catch { return null }
}

export function chromePath() {
  if (process.env.ZH_CHROME) return process.env.ZH_CHROME
  const cache = join(homedir(), '.cache/puppeteer/chrome')
  if (!existsSync(cache)) return null
  for (const dir of readdirSync(cache).sort().reverse()) {
    for (const rel of [
      'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
      'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
      'chrome-linux64/chrome'
    ]) {
      const p = join(cache, dir, rel)
      if (existsSync(p)) return p
    }
  }
  return null
}

export function firefoxPath() {
  if (process.env.ZH_FIREFOX) return process.env.ZH_FIREFOX
  const mac = '/Applications/Firefox.app/Contents/MacOS/firefox'
  return existsSync(mac) ? mac : which('firefox')
}

// Sous Firefox, puppeteer ne peut ouvrir une page de l'extension qu'en y naviguant
// depuis une page web : la copie de test la déclare accessible (jamais publiée).
function firefoxTestCopy() {
  const src = join(ROOT, 'dist/firefox')
  const dir = mkdtempSync(join(tmpdir(), 'zeddherald-ff-'))
  cpSync(src, dir, { recursive: true })
  const path = join(dir, 'manifest.json')
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  manifest.web_accessible_resources = [{ resources: ['*'], matches: ['<all_urls>'] }]
  writeFileSync(path, JSON.stringify(manifest))
  return dir
}

/**
 * Lance un navigateur avec l'extension. `hosts` : noms à résoudre vers le serveur local.
 * @returns contexte { kind, browser, base, server, page(), openExt(), api(), stateOf(), close() }
 */
export async function launch(kind, { server, hosts, lang = 'fr' }) {
  const ci = !!process.env.CI
  let browser, base, cleanup = () => {}
  if (kind === 'chrome') {
    const dir = join(ROOT, 'dist/chrome')
    browser = await puppeteer.launch({
      executablePath: chromePath(), headless: true,
      env: { ...process.env, LANGUAGE: lang },
      args: [
        `--disable-extensions-except=${dir}`, `--load-extension=${dir}`,
        '--host-resolver-rules=MAP * 127.0.0.1', '--no-first-run', `--lang=${lang}`,
        ...(process.platform === 'darwin' ? ['-AppleLanguages', `(${lang})`] : []),
        ...(ci ? ['--no-sandbox'] : [])
      ]
    })
    const sw = await browser.waitForTarget(t => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'), { timeout: 15000 })
    base = `chrome-extension://${new URL(sw.url()).host}`
    const worker = await sw.worker()
    for (let i = 0; i < 100 && !(await worker.evaluate(() => chrome.webNavigation.onCommitted.hasListeners()).catch(() => false)); i++) await sleep(100)
  } else {
    const dir = firefoxTestCopy()
    cleanup = () => rmSync(dir, { recursive: true, force: true })
    browser = await puppeteer.launch({
      browser: 'firefox', executablePath: firefoxPath(), headless: true,
      env: { ...process.env, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: '1' },
      extraPrefsFirefox: {
        'extensions.webextensions.uuids': JSON.stringify({ [FIREFOX_ID]: FIREFOX_UUID }),
        'network.dns.localDomains': hosts.join(','),
        'browser.contentblocking.category': 'standard',
        'intl.locale.requested': lang
      }
    })
    await browser.installExtension(dir)
    await sleep(2000)
    base = `moz-extension://${FIREFOX_UUID}`
  }

  // Page de contrôle : une page de l'extension, pour interroger son état.
  const ctx = { kind, browser, base, server }
  ctx.page = async () => browser.newPage()
  ctx.openExt = async (page, path) => {
    if (kind === 'chrome') { await page.goto(`${base}/${path}`); await sleep(500); return page }
    if (!/^(https?|moz-extension):/.test(page.url())) await page.goto(server.url('www.depart.test'))
    const target = `${base}/${path}`
    await page.evaluate(u => { location.href = u }, target)
    for (let i = 0; i < 60 && !page.url().startsWith(target.split('?')[0]); i++) await sleep(100)
    await sleep(900)
    return page
  }
  ctx.probe = await ctx.openExt(await ctx.page(), 'popup/index.html')
  /** Exécute `fn(api, arg)` dans une page de l'extension (api = browser ou chrome). */
  ctx.api = (fn, arg) => ctx.probe.evaluate(new Function('arg', `const api = globalThis.browser ?? globalThis.chrome; return (${fn})(api, arg)`), arg)
  /** État d'analyse de l'onglet dont l'adresse contient `needle`. */
  ctx.stateOf = needle => ctx.api(async (api, n) => {
    const tab = (await api.tabs.query({})).find(t => (t.url || '').includes(n))
    return tab ? api.runtime.sendMessage({ type: 'GET_STATE', tabId: tab.id }) : null
  }, needle)
  ctx.tabUrls = () => ctx.api(async api => (await api.tabs.query({})).map(t => t.url || ''))
  ctx.storage = () => ctx.api(api => api.storage.local.get(null))
  ctx.setStorage = items => ctx.api((api, i) => api.storage.local.set(i), items)
  ctx.visit = async (url, wait = 1200) => {
    const p = await browser.newPage()
    await p.goto(url, { waitUntil: 'load' })
    await sleep(wait)
    return p
  }
  ctx.close = async () => { await browser.close(); cleanup() }
  return ctx
}
