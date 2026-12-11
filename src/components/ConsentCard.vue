<!--
  Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
  Licensed under the Apache License, Version 2.0
  https://www.apache.org/licenses/LICENSE-2.0
-->
<template>
  <div v-if="info" class="consent" :class="info.tone" role="status">
    <svg class="icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path v-if="info.tone === 'bad'" d="m14.5 9.5-5 5m0-5 5 5" />
      <path v-else-if="info.tone === 'ok'" d="m9 12 2 2 4-4" />
      <path v-else-if="info.tone === 'tip'" d="M12 8v4M12 16h.01" />
    </svg>
    <div class="text">
      <div class="title">{{ info.title }}</div>
      <p v-for="(line, i) in info.body" :key="i" class="body">{{ line }}</p>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { describeConsent } from '../core/consent-text.js'
import { t, tn, formatTime } from '../i18n.js'

const props = defineProps({ state: { type: Object, required: true } })
// Pas d'astuce « testez le refus » sur un fichier HAR (interaction null).
const info = computed(() => describeConsent(props.state, { t, tn, formatTime }, { live: !!props.state.interaction }))
</script>

<style scoped>
.consent {
  display: flex; gap: 10px; align-items: flex-start; margin: 10px 16px 0; padding: 8px 10px;
  border-radius: 8px; border: 1px solid var(--zh-border); background: var(--zh-panel);
  print-color-adjust: exact; -webkit-print-color-adjust: exact;
}
.icon { flex-shrink: 0; margin-top: 1px; }
.title { font-size: 12px; font-weight: 700; }
.body { font-size: 11px; line-height: 1.45; color: var(--zh-muted); margin-top: 2px; }
.bad { border-color: var(--zh-bad-line); background: var(--zh-bad-bg); }
.bad .icon, .bad .title { color: var(--zh-bad-fg); }
.warn { border-color: var(--zh-warn-line); background: var(--zh-warn-bg); }
.warn .icon, .warn .title { color: var(--zh-warn-fg); }
.ok { border-color: var(--zh-ok-line); background: var(--zh-ok-bg); }
.ok .icon, .ok .title { color: var(--zh-ok-fg); }
.tip .icon, .tip .title { color: var(--zh-info-fg); }
@media print {
  .bad, .warn, .ok { background: var(--zh-panel); }
}
</style>
