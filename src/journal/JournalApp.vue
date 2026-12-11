<!--
  Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
  Licensed under the Apache License, Version 2.0
  https://www.apache.org/licenses/LICENSE-2.0
-->
<template>
  <main class="page">
    <header class="head">
      <h1>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
        {{ t('journal_title') }}
      </h1>
      <p class="lead">{{ t('journal_lead') }}</p>
    </header>

    <section v-if="loaded && !settings.journal && !hasData" class="card off">
      <h2>{{ t('journal_off_title') }}</h2>
      <p>{{ t('journal_off_body') }}</p>
      <button type="button" class="btn primary" @click="setSetting('journal', true)">{{ t('journal_enable') }}</button>
    </section>

    <template v-if="loaded && (settings.journal || hasData)">
      <div class="filters no-print" role="group" :aria-label="t('period_label')">
        <button v-for="p in PERIODS" :key="p.key" type="button" class="seg" :aria-pressed="period === p.key" @click="period = p.key">
          {{ t(`period_${p.key}`) }}
        </button>
      </div>

      <p v-if="!summary.sites" class="empty">{{ t('journal_empty') }}</p>

      <template v-else>
        <section class="tiles">
          <div class="tile"><div class="tile-value">{{ summary.sites }}</div><div class="tile-label">{{ t('stat_sites') }}</div></div>
          <div class="tile"><div class="tile-value">{{ summary.visits }}</div><div class="tile-label">{{ t('stat_visits') }}</div></div>
          <div class="tile">
            <div class="tile-value" :style="{ color: scoreColor(summary.averageScore) }">{{ summary.averageScore }}<span class="tile-unit">/100</span></div>
            <div class="tile-label">{{ t('stat_average') }}</div>
          </div>
          <div class="tile"><div class="tile-value">{{ formatPercent(summary.shares.major) }}</div><div class="tile-label">{{ t('stat_major') }}</div></div>
          <div class="tile"><div class="tile-value">{{ formatPercent(summary.shares.before) }}</div><div class="tile-label">{{ t('stat_before') }}</div></div>
          <div v-if="summary.refusedSites" class="tile" :title="tn('stat_refusal_hint', summary.refusedSites)">
            <div class="tile-value">{{ formatPercent(summary.shares.refusalIgnored) }}</div><div class="tile-label">{{ t('stat_refusal') }}</div>
          </div>
        </section>

        <section class="card">
          <h2>{{ t('actors_title') }}</h2>
          <p class="hint">{{ t('actors_hint') }}</p>
          <p v-if="!summary.actors.length" class="empty">{{ t('actors_none') }}</p>
          <ol v-else class="bars">
            <li
              v-for="a in summary.actors.slice(0, 12)" :key="a.name" class="bar-row" tabindex="0"
              :title="t('actor_share', a.name, a.sites, summary.sites)" :aria-label="t('actor_share', a.name, a.sites, summary.sites)"
            >
              <span class="bar-name">{{ a.name }}</span>
              <span class="bar-track" aria-hidden="true"><span class="bar-fill" :style="{ width: `${Math.max(a.share * 100, 1.5)}%` }"></span></span>
              <span class="bar-value">{{ formatPercent(a.share) }}</span>
            </li>
          </ol>
        </section>

        <div v-if="summary.worst.length || summary.best.length" class="two">
          <section v-if="summary.worst.length" class="card">
            <h2>{{ t('worst_title') }}</h2>
            <ol class="sites">
              <li v-for="s in summary.worst" :key="s.domain">
                <button type="button" class="site-btn" @click="select(s.domain)">
                  <span class="site-domain">{{ s.domain }}</span>
                  <span class="site-score" :style="{ color: scoreColor(s.score) }">{{ s.score }}</span>
                </button>
              </li>
            </ol>
          </section>
          <section v-if="summary.best.length" class="card">
            <h2>{{ t('best_title') }}</h2>
            <ol class="sites">
              <li v-for="s in summary.best" :key="s.domain">
                <button type="button" class="site-btn" @click="select(s.domain)">
                  <span class="site-domain">{{ s.domain }}</span>
                  <span class="site-score" :style="{ color: scoreColor(s.score) }">{{ s.score }}</span>
                </button>
              </li>
            </ol>
          </section>
        </div>

        <section ref="sitesSection" class="card">
          <h2>{{ t('sites_title') }} ({{ summary.sites }})</h2>
          <input v-model="filter" type="search" class="search no-print" :placeholder="t('sites_filter')" :aria-label="t('sites_filter')" />
          <ul class="site-list">
            <li v-for="s in filteredSites" :key="s.domain">
              <button type="button" class="site-btn" :aria-expanded="selected === s.domain" @click="select(s.domain)">
                <span class="site-domain">{{ s.domain }}</span>
                <span class="site-meta">{{ tn('site_visits', s.visits) }} · {{ t('site_worst', s.worst) }}</span>
                <span class="site-score" :style="{ color: scoreColor(s.score) }">{{ s.score }}</span>
              </button>
              <div v-if="selected === s.domain" class="evolution">
                <table>
                  <caption>{{ t('evolution_title', s.domain) }}</caption>
                  <thead><tr><th scope="col">{{ t('col_day') }}</th><th scope="col" class="w">{{ t('col_score') }}</th><th scope="col"></th></tr></thead>
                  <tbody>
                    <tr v-for="p in s.series" :key="p.day" :title="`${formatDay(p.day)} · ${p.score}/100 · ${t('site_worst', p.worst)} · ${tn('site_visits', p.visits)}`">
                      <td class="day">{{ formatDay(p.day) }}</td>
                      <td class="w"><span class="bar-track small" aria-hidden="true"><span class="bar-fill" :style="{ width: `${Math.max(p.score, 1.5)}%`, background: scoreColor(p.score) }"></span></span></td>
                      <td class="num">{{ p.score }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </li>
          </ul>
        </section>
      </template>
    </template>

    <section v-if="loaded" id="settings" class="card settings no-print">
      <h2>{{ t('settings_title') }}</h2>
      <label class="row">
        <input type="checkbox" :checked="settings.journal" @change="setSetting('journal', $event.target.checked)" />
        <span>{{ t('settings_journal') }}<small>{{ t('settings_journal_hint') }}</small></span>
      </label>
      <label class="row">
        <span>{{ t('settings_retention') }}</span>
        <select :value="settings.retentionDays" @change="setSetting('retentionDays', Number($event.target.value))">
          <option v-for="d in RETENTION_CHOICES" :key="d" :value="d">{{ t('retention_days', d) }}</option>
        </select>
      </label>
      <p class="hint">{{ t('settings_language') }}</p>
      <div class="actions">
        <button type="button" class="btn" :disabled="!hasData" @click="exportJson">{{ t('export_json') }}</button>
        <button type="button" class="btn" :disabled="!hasData" @click="exportCsv">{{ t('export_csv') }}</button>
        <label class="btn">
          {{ t('import_json') }}
          <input type="file" accept=".json,application/json" class="sr-only" @change="importFile" />
        </label>
        <button type="button" class="btn danger" :disabled="!hasData" @click="purge">{{ confirmPurge ? t('purge_confirm') : t('purge') }}</button>
      </div>
      <p v-if="message" class="notice" role="status">{{ message }}</p>
      <p class="hint">{{ t('storage_note') }}</p>
    </section>

    <footer class="foot">{{ t('report_footer', version) }}</footer>
  </main>
</template>

<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import browser from 'webextension-polyfill'
import {
  DAY_PREFIX, DEFAULT_SETTINGS, RETENTION_CHOICES, dayKey, shiftDay, daysFromStorage, summarize,
  staleKeys, toJsonExport, toCsv, parseImport, mergeImport
} from '../core/journal.js'
import { scoreColor } from '../core/rules.js'
import { t, tn, formatDay, formatPercent } from '../i18n.js'

// Firefox refuse d'écrire dans storage les objets réactifs de Vue (Proxy non clonable).
const plain = value => JSON.parse(JSON.stringify(value))

const PERIODS = [{ key: '7', days: 7 }, { key: '30', days: 30 }, { key: 'all', days: null }]

const version = browser.runtime.getManifest().version
const loaded = ref(false)
const settings = ref({ ...DEFAULT_SETTINGS })
const days = ref({})
const period = ref('30')
const filter = ref('')
const selected = ref(null)
const message = ref('')
const confirmPurge = ref(false)
const sitesSection = ref(null)

document.title = `ZeddHerald · ${t('journal_title')}`

const hasData = computed(() => Object.keys(days.value).length > 0)
const summary = computed(() => {
  const today = dayKey(Date.now())
  const p = PERIODS.find(x => x.key === period.value)
  const from = p.days ? shiftDay(today, p.days - 1) : '0000-00-00'
  return summarize(days.value, from, today)
})
const filteredSites = computed(() => {
  const q = filter.value.trim().toLowerCase()
  return q ? summary.value.siteList.filter(s => s.domain.includes(q)) : summary.value.siteList
})

async function load() {
  const all = await browser.storage.local.get(null)
  settings.value = { ...DEFAULT_SETTINGS, ...all.settings }
  days.value = daysFromStorage(all)
  loaded.value = true
}

async function setSetting(key, value) {
  settings.value = { ...settings.value, [key]: value }
  await browser.storage.local.set({ settings: plain(settings.value) })
  if (key === 'retentionDays') await prune()
}

async function prune() {
  const stale = staleKeys(Object.keys(days.value).map(d => DAY_PREFIX + d), settings.value.retentionDays, dayKey(Date.now()))
  if (stale.length) await browser.storage.local.remove(stale)
}

async function select(domain) {
  selected.value = selected.value === domain ? null : domain
  filter.value = ''
  await nextTick()
  if (selected.value) sitesSection.value?.querySelector('[aria-expanded="true"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}

function download(name, type, content) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
const fileStem = () => `zeddherald-journal-${dayKey(Date.now())}`
const exportJson = () => download(`${fileStem()}.json`, 'application/json', JSON.stringify(toJsonExport(days.value, Date.now()), null, 1))
const exportCsv = () => download(`${fileStem()}.csv`, 'text/csv;charset=utf-8', '\uFEFF' + toCsv(days.value))

async function importFile(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  message.value = ''
  if (!file) return
  try {
    if (file.size > 50 * 1024 * 1024) throw Object.assign(new Error('too big'), { code: 'journal_invalid' })
    const imported = parseImport(JSON.parse(await file.text()))
    const oldest = shiftDay(dayKey(Date.now()), settings.value.retentionDays - 1)
    let skipped = 0
    for (const day of Object.keys(imported)) {
      if (day < oldest) { delete imported[day]; skipped++ }
    }
    const changed = mergeImport(days.value, imported)
    const n = Object.keys(changed).length
    if (n) await browser.storage.local.set(plain(Object.fromEntries(Object.entries(changed).map(([d, v]) => [DAY_PREFIX + d, v]))))
    message.value = [n ? tn('import_done', n) : t('import_nothing'), skipped ? tn('import_skipped', skipped) : ''].filter(Boolean).join(' ')
  } catch {
    message.value = t('err_journal_invalid')
  }
}

async function purge() {
  if (!confirmPurge.value) {
    confirmPurge.value = true
    setTimeout(() => { confirmPurge.value = false }, 5000)
    return
  }
  confirmPurge.value = false
  await browser.runtime.sendMessage({ type: 'JOURNAL_DROP_PENDING' }).catch(() => {})
  await browser.storage.local.remove(Object.keys(days.value).map(d => DAY_PREFIX + d))
  selected.value = null
  message.value = t('purge_done')
}

onMounted(async () => {
  await load()
  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return
    const next = { ...days.value }
    for (const [k, c] of Object.entries(changes)) {
      if (k === 'settings') settings.value = { ...DEFAULT_SETTINGS, ...c.newValue }
      else if (k.startsWith(DAY_PREFIX)) {
        if (c.newValue) next[k.slice(DAY_PREFIX.length)] = c.newValue
        else delete next[k.slice(DAY_PREFIX.length)]
      }
    }
    days.value = next
  })
})
</script>

<style scoped>
.page { max-width: 760px; margin: 0 auto; padding: 32px 16px 48px; }
.head h1 { display: flex; align-items: center; gap: 8px; font-size: 22px; margin-bottom: 8px; }
.lead { font-size: 13px; line-height: 1.55; color: var(--zh-muted); margin-bottom: 20px; max-width: 60ch; }
h2 { font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--zh-muted); font-weight: 600; margin-bottom: 6px; }
.card { background: var(--zh-panel); border-radius: 10px; padding: 14px 16px; margin-top: 12px; }
.card.off h2 { font-size: 15px; text-transform: none; letter-spacing: 0; color: var(--zh-text); }
.card.off p { font-size: 13px; line-height: 1.55; color: var(--zh-muted); margin-bottom: 12px; max-width: 60ch; }
.hint { font-size: 11px; color: var(--zh-dim); margin-bottom: 10px; line-height: 1.5; }
.empty { font-size: 13px; color: var(--zh-muted); margin-top: 12px; }
.filters { display: inline-flex; border: 1px solid #334155; border-radius: 8px; overflow: hidden; }
.seg { font: inherit; font-size: 12px; background: none; border: 0; color: var(--zh-muted); padding: 6px 14px; cursor: pointer; }
.seg + .seg { border-left: 1px solid #334155; }
.seg[aria-pressed="true"] { background: var(--zh-panel); color: var(--zh-text); font-weight: 600; }
.seg:focus-visible, .site-btn:focus-visible, .bar-row:focus-visible, .btn:focus-visible { outline: 2px solid var(--zh-link); outline-offset: 2px; }
.tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px; margin-top: 12px; }
.tile { background: var(--zh-panel); border-radius: 10px; padding: 12px; }
.tile-value { font-size: 24px; font-weight: 700; line-height: 1.1; font-variant-numeric: tabular-nums; }
.tile-unit { font-size: 12px; color: var(--zh-muted); font-weight: 400; }
.tile-label { font-size: 11px; color: var(--zh-muted); margin-top: 4px; line-height: 1.35; }
.bars { list-style: none; display: flex; flex-direction: column; gap: 6px; }
.bar-row { display: grid; grid-template-columns: minmax(110px, 200px) 1fr 44px; align-items: center; gap: 10px; border-radius: 4px; }
.bar-name { font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bar-track { height: 10px; background: var(--zh-bg); border-radius: 0 4px 4px 0; overflow: hidden; display: block; }
.bar-track.small { height: 8px; }
.bar-fill { display: block; height: 100%; background: var(--zh-link); border-radius: 0 4px 4px 0; }
.bar-row:hover .bar-fill { filter: brightness(1.2); }
.bar-value { font-size: 12px; text-align: right; font-variant-numeric: tabular-nums; color: var(--zh-text); }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.two .card { margin-top: 12px; }
@media (max-width: 560px) { .two { grid-template-columns: 1fr; } }
.sites, .site-list { list-style: none; display: flex; flex-direction: column; gap: 3px; }
.site-btn {
  width: 100%; display: flex; align-items: baseline; gap: 8px; padding: 6px 8px; background: var(--zh-bg);
  border: 0; border-radius: 6px; color: inherit; font: inherit; text-align: left; cursor: pointer;
}
.site-btn:hover { filter: brightness(1.15); }
.site-domain { flex: 1; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.site-meta { font-size: 11px; color: var(--zh-dim); white-space: nowrap; }
.site-score { font-size: 13px; font-weight: 700; font-variant-numeric: tabular-nums; min-width: 28px; text-align: right; }
.search { width: 100%; font: inherit; font-size: 12px; color: var(--zh-text); background: var(--zh-bg); border: 1px solid #334155; border-radius: 6px; padding: 6px 8px; margin: 4px 0 8px; }
.evolution { padding: 6px 8px 10px; }
table { width: 100%; border-collapse: collapse; font-size: 12px; }
caption { text-align: left; font-size: 11px; color: var(--zh-muted); padding: 4px 0 6px; }
th { text-align: left; font-weight: 500; color: var(--zh-dim); font-size: 11px; padding: 2px 4px; }
td { padding: 3px 4px; }
td.day { white-space: nowrap; color: var(--zh-muted); width: 1%; }
td.num { text-align: right; font-variant-numeric: tabular-nums; width: 1%; }
.w { width: 100%; }
.settings .row { display: flex; align-items: center; gap: 10px; font-size: 13px; margin: 8px 0; }
.settings .row small { display: block; font-size: 11px; color: var(--zh-dim); margin-top: 2px; }
select { font: inherit; font-size: 12px; color: var(--zh-text); background: var(--zh-bg); border: 1px solid #334155; border-radius: 6px; padding: 4px 6px; }
.actions { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0; }
.btn {
  font: inherit; font-size: 12px; font-weight: 600; color: var(--zh-text); background: var(--zh-bg);
  border: 1px solid #334155; border-radius: 6px; padding: 6px 12px; cursor: pointer;
}
.btn:hover { border-color: var(--zh-link); }
.btn:disabled { opacity: 0.45; cursor: default; }
.btn.primary { background: #1d4ed8; border-color: #1d4ed8; color: #fff; }
.btn.danger { color: #fca5a5; border-color: #7f1d1d; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.notice { font-size: 12px; color: var(--zh-text); background: var(--zh-bg); border-radius: 6px; padding: 8px 10px; margin-bottom: 8px; }
.foot { margin-top: 28px; text-align: center; font-size: 11px; color: var(--zh-dim); }
@media print {
  .page { padding: 0; max-width: none; }
  .card, .tile { border: 1px solid var(--zh-border); }
  .bar-fill, .bar-track { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
}
</style>
