<!--
  Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
  Licensed under the Apache License, Version 2.0
  https://www.apache.org/licenses/LICENSE-2.0
-->
<template>
  <div class="popup">
    <header class="header">
      <div class="logo">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
        </svg>
        <span>ZeddHerald</span>
      </div>
      <div class="domain">{{ state?.domain || '—' }}</div>
    </header>

    <div v-if="loading" class="center-state" role="status">
      <div class="spinner" aria-hidden="true"></div>
      <p>{{ t('popup_loading') }}</p>
    </div>

    <div v-else-if="!state" class="center-state">
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" focusable="false">
        <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
      </svg>
      <p>{{ needsReload ? t('popup_reload') : t('popup_system') }}</p>
    </div>

    <main v-else>
      <ScoreReport :state="state" />
    </main>

    <footer class="footer">
      <nav class="links">
        <a v-if="state && tabId != null" href="#" @click.prevent="open(`report/index.html?tab=${tabId}`)">{{ t('footer_full_report') }}</a>
        <a href="#" @click.prevent="open('journal/index.html')">{{ t('footer_journal') }}</a>
        <a href="#" @click.prevent="open('report/index.html')">{{ t('footer_har') }}</a>
      </nav>
      <div class="meta">
        {{ t('footer_version', version) }}<template v-if="state?.listVersion"> · {{ t('footer_list', state.listVersion) }}</template>
      </div>
    </footer>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import browser from 'webextension-polyfill'
import ScoreReport from '../components/ScoreReport.vue'
import { t } from '../i18n.js'

const state = ref(null)
const loading = ref(true)
const needsReload = ref(false)
const tabId = ref(null)
const version = browser.runtime.getManifest().version

async function open(path) {
  await browser.tabs.create({ url: browser.runtime.getURL(path) })
  window.close()
}

onMounted(async () => {
  browser.runtime.onMessage.addListener((message, sender) => {
    if (sender.id !== browser.runtime.id) return
    if (message?.type === 'STATE_UPDATE' && message.tabId === tabId.value) {
      state.value = message.state
      needsReload.value = false
      loading.value = false
    }
  })

  try {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true })
    if (tab?.id == null) return
    tabId.value = tab.id
    const response = await browser.runtime.sendMessage({ type: 'GET_STATE', tabId: tab.id })
    // Une mise à jour en direct a pu arriver pendant l'attente : elle est plus récente.
    if (!state.value) state.value = response
    // Sans permission "tabs", l'URL n'est visible que pour les pages web (host permission).
    needsReload.value = !state.value && /^https?:\/\//.test(tab.url ?? '')
  } catch (e) {
    console.error('[ZH] Popup :', e)
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.popup { min-height: 200px; max-height: 580px; overflow-y: auto; }
.header { padding: 12px 16px 10px; border-bottom: 1px solid var(--zh-border); display: flex; align-items: center; justify-content: space-between; }
.logo { display: flex; align-items: center; gap: 6px; font-weight: 600; font-size: 13px; color: var(--zh-muted); }
.domain { font-size: 12px; color: var(--zh-muted); max-width: 180px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.center-state {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px;
  padding: 32px 16px; color: var(--zh-muted); font-size: 13px; text-align: center; line-height: 1.5;
}
.spinner { width: 24px; height: 24px; border: 2px solid var(--zh-panel); border-top-color: var(--zh-link); border-radius: 50%; animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.footer { padding: 8px 16px; font-size: 11px; color: var(--zh-muted); display: flex; flex-direction: column; gap: 4px; }
.links { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 10px; }
.links a { text-decoration: none; }
.links a:hover, .links a:focus-visible { text-decoration: underline; }
.meta { color: var(--zh-dim); }
@media (prefers-reduced-motion: reduce) { .spinner { animation: none; opacity: 0.6; } }
</style>
