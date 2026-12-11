// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Captures des fiches des stores (1280×800) et vignette promotionnelle (440×280),
// en français et en anglais, prises sur l'extension compilée (dist/chrome) avec
// des sites fictifs (domaines example.*). Sortie : store/images/.
//   npm run build:chrome && npm run store:assets

import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { startServer, launch, sleep } from '../tests/e2e/harness.mjs'
import { Z_MARK, ZEDD_LOGO, brandSvg } from '../src/brand.js'

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../store/images')
mkdirSync(OUT, { recursive: true })

const routes = {}
const server = await startServer(routes)
const U = server.url
const script = src => `<script src="${src}"></script>`
const ARTICLE = `<!doctype html><meta charset="utf-8"><title>Example</title><h1>Example</h1>`
routes['www.example.com/'] = {
  // 100 − 20 (DoubleClick) − 10 (Criteo) − 3 (GTM) − 5 (HTTP) = 62 ; après le refus, Taboola : − 8 − 15 = 39.
  body: `${ARTICLE}${script(U('securepubads.doubleclick.net', '/tag.js'))}
${script(U('static.criteo.net', '/ld.js'))}${script(U('www.googletagmanager.com', '/gtm.js'))}
${script(U('sdk.privacy-center.org', '/loader.js'))}
<div id="didomi-host"><button id="didomi-notice-disagree-button">Refuser</button></div>
<script>document.getElementById('didomi-notice-disagree-button').addEventListener('click', () => {
  setTimeout(() => { const s = document.createElement('script'); s.src = '${U('cdn.taboola.com', '/loader.js')}'; document.body.append(s) }, 300)
})</script>`
}

const TEXT = {
  fr: {
    score: ['Un score sur 100, qui s’explique', 'Chaque point retiré est rattaché à un domaine précis : régies, fingerprinting, cookies tiers.'],
    refusal: ['Votre refus est-il respecté ?', 'Cliquez « Refuser » : ZeddHerald signale les trackers contactés malgré tout.'],
    journal: ['Qui vous suit le plus', 'Le journal, si vous l’activez : acteurs, pays de leur siège, sites les moins respectueux.'],
    welcome: ['Un miroir, pas un bloqueur', 'Aucun compte, aucun serveur : tout est calculé et gardé dans votre navigateur.'],
    tagline: 'Un miroir de votre vie privée en ligne'
  },
  en: {
    score: ['A score out of 100 that explains itself', 'Every point taken off is tied to a specific domain: ad networks, fingerprinting, third-party cookies.'],
    refusal: ['Is your refusal respected?', 'Click "Reject": ZeddHerald flags the trackers contacted anyway.'],
    journal: ['Who follows you most', 'The journal, if you turn it on: players, their home country, the least respectful sites.'],
    welcome: ['A mirror, not a blocker', 'No account, no server: everything is computed and kept in your browser.'],
    tagline: 'A mirror of your privacy online'
  }
}

// Mise en page d'une capture : titre à gauche, vue de l'extension à droite.
function frame([title, body], png, light) {
  const bg = light ? '#e2e8f0' : '#0b1222'
  const fg = light ? '#0f172a' : '#f1f5f9'
  const muted = light ? '#334155' : '#a3b1c6'
  return `<!doctype html><meta charset="utf-8"><body style="margin:0;width:1280px;height:800px;display:flex;align-items:center;gap:56px;padding:0 72px;box-sizing:border-box;background:${bg};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
<div style="flex:1 1 0"><div style="display:flex;align-items:center;gap:10px;color:${muted};font-size:20px;font-weight:600;margin-bottom:28px">
${brandSvg(Z_MARK, { accent: light ? '#2563eb' : '#60a5fa', body: fg, height: 26 })}ZeddHerald</div>
<h1 style="font-size:46px;line-height:1.12;margin:0 0 22px;color:${fg};letter-spacing:-0.5px">${title}</h1>
<p style="font-size:22px;line-height:1.5;margin:0;color:${muted}">${body}</p></div>
<img src="data:image/png;base64,${png}" style="max-height:700px;max-width:640px;border-radius:14px;box-shadow:0 24px 60px rgba(0,0,0,.35)"></body>`
}

async function capture(lang) {
  const ctx = await launch('chrome', { server, hosts: [], lang })
  const t = TEXT[lang]
  const shots = {}
  const setTheme = theme => ctx.api(async (api, th) => { const { settings } = await api.storage.local.get('settings'); await api.storage.local.set({ settings: { ...settings, theme: th } }) }, theme)

  // 1. Score : la vue de la popup (rapport à 380 px).
  const site = await ctx.visit(U('www.example.com'), 1500)
  const tabId = await ctx.api(async api => (await api.tabs.query({})).find(x => (x.url || '').includes('example.com'))?.id)
  const rep = await ctx.page()
  await rep.setViewport({ width: 380, height: 1200, deviceScaleFactor: 2 })
  await ctx.openExt(rep, `report/index.html?tab=${tabId}`)
  await rep.evaluate(() => document.querySelector('.penalty.active .penalty-row')?.click())
  await sleep(300)
  shots.score = await rep.screenshot({ encoding: 'base64', clip: { x: 0, y: 0, width: 380, height: 760 } })

  // 2. Refus : clic « Refuser » sur le site, puis la carte de consentement.
  await site.bringToFront()
  await site.click('#didomi-notice-disagree-button')
  await sleep(1500)
  await rep.reload(); await sleep(700)
  const top = await (await rep.$('.report')).boundingBox()
  const card = await (await rep.$('.consent')).boundingBox()
  shots.refusal = await rep.screenshot({ encoding: 'base64', clip: { x: top.x, y: top.y, width: top.width, height: card.y + card.height + 12 - top.y } })

  // 3. Journal : un mois fictif.
  const days = {}
  const now = new Date()
  const key = n => { const d = new Date(now); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
  const SITES = [
    ['news.example.com', 41, ['Google', 'Criteo', 'Facebook', 'Taboola', 'Médiamétrie']],
    ['shop.example.net', 58, ['Google', 'Criteo', 'Amazon.com', 'Facebook']],
    ['video.example.org', 35, ['Google', 'Facebook', 'Microsoft']],
    ['blog.example.com', 72, ['Google', 'Automattic']],
    ['bank.example.fr', 88, ['AT Internet (Piano)']],
    ['forum.example.org', 63, ['Google', 'Microsoft', 'Criteo']],
    ['gov.example.fr', 95, []]
  ]
  for (let n = 0; n < 24; n++) {
    days[`j:${key(n)}`] = Object.fromEntries(SITES.filter((_, i) => (n + i) % 3 !== 0).map(([d, s, a]) => {
      // Cette semaine : deux nouveaux acteurs sur le site de vidéos.
      const actors = d === 'video.example.org' && n < 5 ? [...a, 'ByteDance', 'Index Exchange'] : a
      return [d, { n: 1 + ((n + s) % 4), s: Math.min(100, s + ((n * 7) % 9) - 4), m: s - 4, t: 0, a: actors, c: a.includes('Google') ? { advertising_major: 1 } : {} }]
    }))
  }
  await ctx.setStorage({ ...days, settings: { journal: true, retentionDays: 90 } })
  const j = await ctx.page()
  await j.setViewport({ width: 760, height: 1500, deviceScaleFactor: 1.5 })
  await ctx.openExt(j, 'journal/index.html')
  await sleep(500)
  await j.evaluate(() => document.querySelector('.actor .bar-row')?.click())
  await sleep(300)
  const tiles = await (await j.$('.tiles')).boundingBox()
  shots.journal = await j.screenshot({ encoding: 'base64', clip: { x: 0, y: tiles.y - 8, width: 760, height: 900 } })

  // 4. Accueil, en thème clair.
  await setTheme('light')
  const w = await ctx.page()
  await w.setViewport({ width: 760, height: 1100, deviceScaleFactor: 1.5 })
  await ctx.openExt(w, 'welcome/index.html')
  shots.welcome = await w.screenshot({ encoding: 'base64', clip: { x: 0, y: 0, width: 760, height: 820 } })
  await setTheme('system')

  // Mise en page finale.
  const out = await ctx.page()
  await out.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
  let i = 1
  for (const name of ['score', 'refusal', 'journal', 'welcome']) {
    await out.setContent(frame(t[name], shots[name], name === 'welcome'))
    await sleep(200)
    writeFileSync(resolve(OUT, `${lang}-${i++}-${name}.png`), await out.screenshot({ type: 'png' }))
  }

  // Vignette promotionnelle (Chrome Web Store, 440×280).
  await out.setViewport({ width: 440, height: 280, deviceScaleFactor: 1 })
  await out.setContent(`<!doctype html><meta charset="utf-8"><body style="margin:0;width:440px;height:280px;display:flex;flex-direction:column;justify-content:center;padding:0 40px;box-sizing:border-box;background:#0f172a;color:#f1f5f9;position:relative;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
${brandSvg(Z_MARK, { accent: '#60a5fa', body: '#f8fafc', height: 54 })}
<div style="font-size:40px;font-weight:800;margin:14px 0 6px;letter-spacing:-0.5px">ZeddHerald</div>
<div style="font-size:18px;color:#a3b1c6">${t.tagline}</div>
<div style="position:absolute;right:28px;bottom:22px;opacity:.9">${brandSvg(ZEDD_LOGO, { accent: '#60a5fa', body: '#a3b1c6', height: 14 })}</div></body>`)
  writeFileSync(resolve(OUT, `${lang}-promo-440x280.png`), await out.screenshot({ type: 'png' }))
  await ctx.close()
}

try {
  for (const lang of ['fr', 'en']) await capture(lang)
  console.log(`✓ ${OUT}`)
} finally {
  await server.close()
}
