// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Tests de bout en bout, dans Chrome et dans Firefox, sur l'extension compilée.
//   npm run build && npm run test:e2e
// Un navigateur introuvable est sauté (voir harness.mjs pour les chemins).

import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { startServer, launch, chromePath, firefoxPath, sleep } from './harness.mjs'
import { contrastAudit } from './contrast.mjs'

// ─── Sites de test ────────────────────────────────────────────────────────────

const routes = {}
const server = await startServer(routes)
const U = server.url
const script = src => `<script src="${src}"></script>`

// Analyse : régies majeures, régie, tag manager, outil de consentement, cookie tiers.
routes['www.analyse.test/'] = {
  body: `<!doctype html><meta charset="utf-8"><h1>Analyse</h1>
${script(U('securepubads.doubleclick.net', '/tag.js'))}${script(U('www.google-analytics.com', '/analytics.js'))}
${script(U('static.criteo.net', '/ld.js'))}${script(U('www.googletagmanager.com', '/gtm.js'))}
${script(U('cdn.cookielaw.org', '/otSDKStub.js'))}${script(U('connect.facebook.net', '/en_US/fbevents.js'))}
${script(U('connect.facebook.net', '/images/logo.js'))}`
}
routes['static.criteo.net/ld.js'] = { body: '/* criteo */', type: 'text/javascript', headers: { 'set-cookie': 'uid=1; Path=/' } }

// Consentement : un site qui charge Criteo après le clic « Refuser ».
routes['www.ignore.test/'] = {
  body: `<!doctype html><meta charset="utf-8"><h1>Refus ignoré</h1>
${script(U('sdk.privacy-center.org', '/loader.js'))}${script(U('www.google-analytics.com', '/analytics.js'))}
<div id="didomi-host"><div class="didomi-popup"><button id="didomi-notice-agree-button">Accepter</button>
<button id="didomi-notice-disagree-button"><span>Refuser</span></button></div></div>
<script>document.getElementById('didomi-notice-disagree-button').addEventListener('click', () => {
  setTimeout(() => { const s = document.createElement('script'); s.src = '${U('static.criteo.net', '/after.js')}'; document.body.append(s) }, 300)
})</script>`
}
routes['www.ignore.test/page2'] = { body: `<!doctype html><meta charset="utf-8"><h1>Page 2</h1>${script(U('securepubads.doubleclick.net', '/ads.js'))}` }

// Comportement : empreintes prises par différents scripts.
const CANVAS_FP = `(() => { const c = document.createElement('canvas'); c.width = 240; c.height = 60; const x = c.getContext('2d');
  x.font = '14px Arial'; x.fillStyle = '#069'; x.fillText('Cwm fjordbank glyphs vext quiz', 2, 15); return c.toDataURL() })()`
const FP_SCRIPTS = {
  'www.empreinte.test/app.js': `${CANVAS_FP}; for (let i = 0; i < 40; i++) document.fonts.check('12px Police' + i)`,
  'static.criteo.net/fp.js': `window.__webgl = (() => { const gl = document.createElement('canvas').getContext('webgl'); if (!gl) return false; gl.getParameter(0x9246); return true })();
    (() => { const a = new OfflineAudioContext(1, 5000, 44100); const o = a.createOscillator(); o.connect(a.destination); o.start(0); a.startRendering() })()`,
  'challenges.cloudflare.com/turnstile.js': CANVAS_FP,
  'cdn.chart.test/chart.js': `(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 200; c.getContext('2d').fillRect(10, 10, 50, 50); window.__chart = c.toDataURL() })()`
}
for (const [k, body] of Object.entries(FP_SCRIPTS)) routes[k] = { body, type: 'text/javascript' }
routes['www.empreinte.test/'] = {
  body: `<!doctype html><meta charset="utf-8"><h1>Empreintes</h1>${Object.keys(FP_SCRIPTS).map(k => script(U(k.split('/')[0], '/' + k.split('/').slice(1).join('/')))).join('')}`
}

// Journal : trois sites ordinaires.
for (const host of ['www.journal.test', 'www.pause.test', 'www.exclu.test']) {
  routes[`${host}/`] = { body: `<!doctype html><meta charset="utf-8"><h1>${host}</h1>${script(U('static.criteo.net', '/j.js'))}${script(U('mc.yandex.ru', '/metrika.js'))}` }
}

const HOSTS = [...new Set(Object.keys(routes).map(k => k.split('/')[0]).concat([
  'www.depart.test', 'securepubads.doubleclick.net', 'www.google-analytics.com', 'www.googletagmanager.com', 'cdn.cookielaw.org',
  'connect.facebook.net', 'sdk.privacy-center.org', 'static.criteo.net', 'challenges.cloudflare.com', 'cdn.chart.test', 'mc.yandex.ru'
]))]

const BROWSERS = [
  { kind: 'chrome', path: chromePath() },
  { kind: 'firefox', path: firefoxPath() }
]

after(() => server.close())

for (const { kind, path } of BROWSERS) {
  describe(kind, { skip: !path && `${kind} introuvable` }, () => {
    let ctx
    before(async () => { ctx = await launch(kind, { server, hosts: HOSTS }) })
    after(async () => { await ctx?.close() })

    it('ouvre la page d’accueil à l’installation', async () => {
      const urls = kind === 'chrome' ? ctx.browser.targets().map(t => t.url()) : await ctx.tabUrls()
      assert.ok(urls.some(u => u.startsWith(ctx.base) && u.includes('/welcome/index.html')), urls.join(' '))
    })

    it('analyse une page et explique le score', async () => {
      await ctx.visit(U('www.analyse.test'))
      const s = await ctx.stateOf('analyse.test')
      const domains = s.requests.trackers.map(t => t.domain).sort()
      assert.deepEqual(domains, ['criteo.net', 'doubleclick.net', 'facebook.net', 'google-analytics.com'])
      assert.deepEqual(s.requests.tagManagers.map(t => t.domain), ['googletagmanager.com'])
      assert.deepEqual(s.requests.cmps.map(t => t.domain), ['cookielaw.org'])
      assert.equal(s.flags.hasThirdPartyCookies, true)
      // 100 − 40 (3 régies majeures, plafond) − 10 (Criteo) − 3 (GTM) − 8 (cookie tiers) − 5 (HTTP)
      assert.equal(s.score, 34)
    })

    it('signale les trackers contactés après un refus et s’en souvient', async () => {
      const p = await ctx.visit(U('www.ignore.test'), 800)
      // Vrai clic : un clic simulé par la page (isTrusted faux) est ignoré, à dessein.
      await p.click('#didomi-notice-disagree-button')
      await sleep(1500)
      const s = await ctx.stateOf('ignore.test')
      assert.equal(s.consent?.decision, 'refuse')
      assert.deepEqual(s.requests.trackers.filter(t => t.afterRefusal).map(t => t.domain), ['criteo.net'])
      assert.equal(s.breakdown.consent, 15)
      await p.goto(U('www.ignore.test', '/page2'), { waitUntil: 'load' }); await sleep(1000)
      const s2 = await ctx.stateOf('ignore.test')
      assert.equal(s2.consent?.source, 'remembered')
      assert.equal(s2.breakdown.consent, 15)
    })

    it('observe les empreintes et nomme le script, sans trahir sa présence', async () => {
      const p = await ctx.visit(U('www.empreinte.test'), 1500)
      const page = await p.evaluate(() => ({
        toString: HTMLCanvasElement.prototype.toDataURL.toString(),
        toStringOfToString: Function.prototype.toString.toString(),
        webgl: window.__webgl,
        chart: typeof window.__chart === 'string'
      }))
      assert.match(page.toString, /^function toDataURL\(\) \{\s*\[native code\]\s*\}$/)
      assert.match(page.toStringOfToString, /^function toString\(\) \{\s*\[native code\]\s*\}$/)
      assert.ok(page.chart)
      const s = await ctx.stateOf('empreinte.test')
      const by = Object.fromEntries(s.observed.filter(o => o.domain !== 'empreinte.test' || o.firstParty).map(o => [o.domain, o]))
      assert.deepEqual(by['empreinte.test'].kinds.sort(), ['canvas', 'fonts'])
      assert.equal(by['empreinte.test'].firstParty, true)
      // WebGL peut manquer sur une machine sans GPU (CI) : l'audio suffit alors.
      assert.deepEqual(by['criteo.net'].kinds.sort(), page.webgl ? ['audio', 'webgl'] : ['audio'])
      assert.ok(!by['criteo.net'].neutral)
      if (by['cloudflare.com']) assert.equal(by['cloudflare.com'].neutral, true)
      assert.ok(!s.observed.some(o => o.domain === 'chart.test'), 'un graphique exporté n’est pas une empreinte')
      assert.equal(s.breakdown.fingerprinting, 25)
    })

    it('tient le journal : visite notée, pause, site exclu', async () => {
      const day = await ctx.api(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })
      // depart.test : page technique d'où Firefox ouvre les pages de l'extension.
      await ctx.setStorage({ settings: { journal: true, retentionDays: 90, excluded: ['depart.test'] } })
      await sleep(300)
      const recorded = async () => Object.keys((await ctx.storage())[`j:${day}`] ?? {}).sort()

      await ctx.visit(U('www.journal.test'), 3500)
      assert.deepEqual(await recorded(), ['journal.test'])

      const j = await ctx.openExt(await ctx.page(), 'journal/index.html')
      await j.evaluate(() => [...document.querySelectorAll('.settings .btn.small')][0].click())
      await sleep(400)
      assert.ok(await j.$('.paused'), 'bandeau de pause')
      await ctx.visit(U('www.pause.test'), 3500)
      assert.deepEqual(await recorded(), ['journal.test'], 'rien n’est noté pendant la pause')

      await j.evaluate(() => document.querySelector('.paused .btn').click())
      await sleep(400)
      await ctx.visit(U('www.exclu.test'), 3500)
      assert.deepEqual(await recorded(), ['exclu.test', 'journal.test'])

      // Exclusion depuis la fiche du site : deux clics, données effacées.
      await j.evaluate(() => [...document.querySelectorAll('.site-btn')].find(b => b.innerText.includes('exclu.test')).click())
      await sleep(300)
      await j.evaluate(() => document.querySelector('.evolution .btn').click())
      await sleep(150)
      await j.evaluate(() => document.querySelector('.evolution .btn').click())
      await sleep(700)
      assert.deepEqual(await recorded(), ['journal.test'])
      assert.deepEqual((await ctx.storage()).settings.excluded, ['depart.test', 'exclu.test'])
      await ctx.visit(U('www.exclu.test'), 3500)
      assert.deepEqual(await recorded(), ['journal.test'], 'un site exclu n’est plus noté')
    })

    it('suit le thème choisi et garde des contrastes lisibles', async () => {
      const tabs = await ctx.api(async api => (await api.tabs.query({})).filter(t => (t.url || '').includes('analyse.test')).map(t => t.id))
      const pages = ['welcome/index.html', `report/index.html?tab=${tabs[0]}`, 'journal/index.html']
      for (const path of pages) {
        const p = await ctx.openExt(await ctx.page(), path)
        await p.evaluate(() => document.querySelectorAll('.penalty-row[aria-expanded="false"]').forEach(b => b.click()))
        for (const theme of ['dark', 'light']) {
          await ctx.api(async (api, th) => { const { settings } = await api.storage.local.get('settings'); await api.storage.local.set({ settings: { ...settings, theme: th } }) }, theme)
          await sleep(400)
          assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), theme, `${path} en ${theme}`)
          assert.deepEqual(await p.evaluate(contrastAudit), [], `${path} en ${theme}`)
        }
      }
    })
  })
}
