<!--
  Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
  Licensed under the Apache License, Version 2.0
  https://www.apache.org/licenses/LICENSE-2.0
-->
<template>
  <main class="page">
    <!-- Rapport complet d'un onglet (ouvert depuis la popup) -->
    <template v-if="liveTab != null">
      <header class="head">
        <h1>
          <BrandMark :height="24" />
          {{ t('report_title_live') }}<template v-if="state"> · {{ state.domain }}</template>
        </h1>
        <p v-if="state" class="lead">{{ t('report_live_meta', formatDate(shownAt), state.listVersion ?? '—') }} <span class="no-print">· {{ t('report_live_note') }}</span></p>
      </header>
      <p v-if="!state && !loading" class="notice">{{ t('report_tab_gone') }}</p>
    </template>

    <!-- Analyse d'un fichier HAR -->
    <template v-else>
      <header class="head">
        <h1>
          <BrandMark :height="24" />
          {{ t('report_title_har') }}
        </h1>
        <p class="lead no-print">{{ t('report_lead') }}</p>
      </header>

      <label
        class="drop no-print" :class="{ over: dragging }"
        @dragover.prevent="dragging = true" @dragleave="dragging = false" @drop.prevent="onDrop"
      >
        <input type="file" accept=".har,application/json" class="sr-only" @change="onPick" />
        <span class="drop-main">{{ fileName || t('report_drop') }}</span>
        <span class="drop-sub">{{ t('report_drop_sub', listVersion) }}</span>
      </label>
      <p v-if="error" class="notice error" role="alert">{{ error }}</p>

      <div v-if="state && capture" class="meta">
        <div class="meta-title">{{ capture.title || state.domain }}</div>
        <div class="meta-url">{{ capture.finalUrl }}</div>
      </div>
      <template v-if="state && capture">
        <p v-if="capture.pageCount > 1" class="notice">{{ t('report_multi', capture.pageCount) }}</p>
        <p v-if="!capture.cookiesKnown" class="notice">{{ t('report_no_cookies') }}</p>
        <p class="notice soft">{{ t('report_no_interaction') }}</p>
      </template>
    </template>

    <section v-if="state" class="result" aria-live="polite">
      <div class="actions no-print">
        <button type="button" class="btn" @click="copyMarkdown">{{ copyLabel }}</button>
        <button type="button" class="btn" @click="print">{{ t('export_print') }}</button>
      </div>
      <div class="card">
        <ScoreReport :key="reportKey" :state="state" wide />
      </div>
    </section>

    <footer class="foot">
      {{ t('report_footer', version) }}<br>
      {{ t('attribution_before') }}
      <a href="https://github.com/duckduckgo/tracker-blocklists" target="_blank" rel="noopener">{{ t('attribution_link') }}</a>
      {{ t('attribution_after') }}
      <p class="by"><a href="https://zedd.fr" target="_blank" rel="noopener">{{ t('made_by') }} <BrandMark variant="zedd" :height="11" label="ZEDD" /></a></p>
    </footer>
  </main>
</template>

<script setup>
import { ref, shallowRef, computed, onMounted } from 'vue'
import browser from 'webextension-polyfill'
import trackerList from '../lists/trackers.json'
import { harToCapture, analyzeCapture } from '../core/replay.js'
import { toMarkdown } from '../core/export.js'
import ScoreReport from '../components/ScoreReport.vue'
import BrandMark from '../components/BrandMark.vue'
import { t, tn, pick, formatDate, formatTime, countryName } from '../i18n.js'

const MAX_BYTES = 200 * 1024 * 1024

const version = browser.runtime.getManifest().version
const listVersion = trackerList.meta?.version ?? '—'
const params = new URLSearchParams(location.search)
const liveTab = /^\d+$/.test(params.get('tab') ?? '') ? Number(params.get('tab')) : null

const loading = ref(liveTab != null)
const dragging = ref(false)
const fileName = ref('')
const error = ref('')
const capture = shallowRef(null)
const state = shallowRef(null)
const shownAt = ref(Date.now())
const reportKey = ref(0)
const copyState = ref('idle')

const copyLabel = computed(() => ({
  idle: t('export_copy'), done: t('export_copied'), failed: t('export_copy_failed')
})[copyState.value])

document.title = `ZeddHerald · ${t(liveTab != null ? 'report_title_live' : 'report_title_har')}`

function show(s) {
  state.value = s
  shownAt.value = Date.now()
}

async function analyze(file) {
  dragging.value = false
  error.value = ''
  state.value = null
  capture.value = null
  if (!file) return
  fileName.value = file.name
  if (file.size > MAX_BYTES) {
    error.value = t('err_too_big')
    return
  }
  try {
    const c = harToCapture(JSON.parse(await file.text()))
    const s = analyzeCapture(c, trackerList)
    if (!s) throw Object.assign(new Error('not analyzable'), { code: 'not_analyzable' })
    capture.value = c
    reportKey.value++
    show(s)
  } catch (e) {
    error.value = e instanceof SyntaxError ? t('err_json')
      : e.code === 'har_invalid' ? t('err_har_invalid')
        : e.code === 'not_analyzable' ? t('err_not_analyzable')
          : String(e.message ?? e)
  }
}

const onPick = e => analyze(e.target.files?.[0])
const onDrop = e => analyze(e.dataTransfer?.files?.[0])

async function copyMarkdown() {
  const md = toMarkdown(state.value, { t, tn, pick, formatDate, formatTime, countryName }, {
    version, at: shownAt.value, url: capture.value?.finalUrl
  })
  try {
    await navigator.clipboard.writeText(md)
    copyState.value = 'done'
  } catch {
    copyState.value = 'failed'
  }
  setTimeout(() => { copyState.value = 'idle' }, 2000)
}

const print = () => window.print()

onMounted(async () => {
  if (liveTab == null) return
  browser.runtime.onMessage.addListener((message, sender) => {
    if (sender.id !== browser.runtime.id) return
    if (message?.type === 'STATE_UPDATE' && message.tabId === liveTab) {
      // Nouvelle page dans l'onglet : on repart d'un rapport neuf (lignes repliées/dépliées).
      if (message.state?.domain !== state.value?.domain) reportKey.value++
      show(message.state)
    }
  })
  try {
    const s = await browser.runtime.sendMessage({ type: 'GET_STATE', tabId: liveTab })
    if (!state.value && s) show(s)
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.page { max-width: 640px; margin: 0 auto; padding: 32px 16px 48px; }
.head h1 { display: flex; align-items: center; gap: 8px; font-size: 20px; margin-bottom: 8px; }
.lead { font-size: 13px; line-height: 1.55; color: var(--zh-muted); margin-bottom: 20px; }
.drop {
  display: flex; flex-direction: column; gap: 4px; align-items: center; text-align: center;
  padding: 28px 16px; border: 1.5px dashed var(--zh-line); border-radius: 10px; cursor: pointer;
  background: var(--zh-drop-bg); transition: border-color 0.15s, background 0.15s;
}
.drop:hover, .drop.over, .drop:focus-within { border-color: var(--zh-link); background: var(--zh-drop-hover); }
.drop-main { font-size: 14px; font-weight: 600; word-break: break-all; }
.drop-sub { font-size: 12px; color: var(--zh-muted); }
.notice { margin-top: 12px; font-size: 12px; line-height: 1.5; color: var(--zh-warn-fg); background: var(--zh-warn-bg); border: 1px solid var(--zh-warn-line); padding: 8px 10px; border-radius: 8px; }
.notice.soft { color: var(--zh-muted); background: transparent; border-color: var(--zh-panel); }
.notice.error { color: var(--zh-bad-fg); background: var(--zh-bad-bg); border-color: var(--zh-bad-line); }
.meta { margin-top: 20px; }
.meta-title { font-size: 15px; font-weight: 600; }
.meta-url { font-size: 12px; color: var(--zh-muted); word-break: break-all; }
.result { margin-top: 16px; }
.actions { display: flex; gap: 8px; justify-content: flex-end; margin-bottom: 8px; }
.btn {
  font: inherit; font-size: 12px; font-weight: 600; color: var(--zh-text); background: var(--zh-panel);
  border: 1px solid var(--zh-line); border-radius: 6px; padding: 6px 12px; cursor: pointer;
}
.btn:hover, .btn:focus-visible { border-color: var(--zh-link); }
.card { border: 1px solid var(--zh-border); border-radius: 10px; overflow: hidden; }
.foot { margin-top: 28px; text-align: center; font-size: 11px; line-height: 1.6; color: var(--zh-muted); }
.by { margin-top: 10px; }
.by a { display: inline-flex; align-items: center; gap: 6px; color: var(--zh-dim); text-decoration: none; font-size: 11px; }
.by a:hover { color: var(--zh-text); }
.by a:focus-visible { outline: 2px solid var(--zh-focus); outline-offset: 2px; border-radius: 3px; }
@media (prefers-reduced-motion: reduce) { .drop { transition: none; } }
@media print {
  .page { padding: 0; max-width: none; }
  .card { border: 0; }
  .notice { color: var(--zh-muted); background: none; border-color: var(--zh-border); }
}
</style>
