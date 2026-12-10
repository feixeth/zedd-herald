<template>
  <div class="popup">
    <!-- Header -->
    <div class="header">
      <div class="logo">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
        </svg>
        <span>ZeddHerald</span>
      </div>
      <div class="domain">{{ state?.domain || '—' }}</div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="center-state">
      <div class="spinner"></div>
      <p>Analyse en cours…</p>
    </div>

    <!-- Page système -->
    <div v-else-if="!state" class="center-state">
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="1.5" aria-hidden="true" focusable="false">
        <circle cx="12" cy="12" r="10"/>
        <line x1="12" y1="8" x2="12" y2="12"/>
        <line x1="12" y1="16" x2="12.01" y2="16"/>
      </svg>
      <p v-if="needsReload">Cette page a été ouverte avant l'activation de ZeddHerald.<br>Rechargez-la pour lancer l'analyse.</p>
      <p v-else>Page système non analysable</p>
    </div>

    <!-- Résultats -->
    <ScoreReport v-else :state="state" />

    <div class="footer">
      <span>ZeddHerald v{{ version }}<template v-if="state?.listVersion"> · liste du {{ state.listVersion }}</template></span>
      <a :href="reportUrl" target="_blank" rel="noopener">Analyser un fichier HAR</a>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import browser from 'webextension-polyfill'
import ScoreReport from '../components/ScoreReport.vue'

const state = ref(null)
const loading = ref(true)
const needsReload = ref(false)
const version = browser.runtime.getManifest().version
const reportUrl = browser.runtime.getURL('report/index.html')

onMounted(async () => {
  let currentTabId = null

  browser.runtime.onMessage.addListener((message, sender) => {
    if (sender.id !== browser.runtime.id) return
    if (message?.type === 'STATE_UPDATE' && message.tabId === currentTabId) {
      state.value = message.state
      needsReload.value = false
      loading.value = false
    }
  })

  try {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true })
    if (!tab?.id) return
    currentTabId = tab.id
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
.popup {
  padding: 0 0 8px;
  background: #0f172a;
  color: #e2e8f0;
  min-height: 200px;
  max-height: 580px;
  overflow-y: auto;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
}
.header {
  padding: 12px 16px 10px;
  border-bottom: 1px solid #1e293b;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.logo {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  font-size: 13px;
  color: #94a3b8;
}
.domain {
  font-size: 12px;
  color: #94a3b8;
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.center-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 32px 16px;
  color: #94a3b8;
  font-size: 13px;
  text-align: center;
  line-height: 1.5;
}
.spinner {
  width: 24px;
  height: 24px;
  border: 2px solid #1e293b;
  border-top-color: #3b82f6;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

.footer {
  text-align: center;
  font-size: 11px;
  color: #94a3b8;
  padding: 8px 0 4px;
}
.footer { display: flex; justify-content: space-between; gap: 8px; padding: 8px 16px 4px; }
.footer a { color: #60a5fa; text-decoration: none; }
.footer a:hover, .footer a:focus-visible { text-decoration: underline; }
@media (prefers-reduced-motion: reduce) {
  .spinner { animation: none; opacity: 0.6; }
}
</style>
