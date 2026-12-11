<!--
  Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
  Licensed under the Apache License, Version 2.0
  https://www.apache.org/licenses/LICENSE-2.0
-->
<template>
  <div class="penalty" :class="{ active, open: isOpen }">
    <button type="button" class="penalty-row" :aria-expanded="isOpen" :aria-controls="panelId" @click="isOpen = !isOpen">
      <svg class="penalty-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <component :is="tag" v-for="([tag, attrs], i) in ICONS[line.key]" :key="i" v-bind="attrs" />
      </svg>
      <span class="penalty-name">{{ t(`line_${line.key}`) }}</span>
      <span class="penalty-status" :class="statusClass">{{ status }}</span>
      <svg class="chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polyline :points="isOpen ? '18 15 12 9 6 15' : '6 9 12 15 18 9'" />
      </svg>
    </button>

    <div v-if="isOpen" :id="panelId" class="panel">
      <p class="panel-info">{{ line.key === 'reputation' ? pick(line.reason) : t(`info_${line.key}`) }}</p>
      <p v-if="rule" class="panel-rule">{{ rule }}</p>
      <ul v-if="line.items.length" class="panel-items">
        <li v-for="item in line.items" :key="item.domain" class="panel-item">
          <span class="who">
            <span class="domain">{{ item.domain }}</span>
            <span v-if="notes(item)" class="owner">{{ notes(item) }}</span>
          </span>
          <span v-if="item.afterRefusal" class="moment refused">{{ t('item_after_refusal') }}</span>
          <span v-else-if="item.beforeInteraction != null" class="moment" :class="{ before: item.beforeInteraction }">
            {{ t(item.beforeInteraction ? 'item_before' : 'item_after') }}
          </span>
          <span class="pts" :class="{ zero: item.points === 0 }">
            {{ item.points > 0 ? `−${item.points}` : t(item.capped ? 'item_capped' : item.uncounted ? 'item_uncounted' : 'item_included') }}
          </span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, useId } from 'vue'
import { t, pick, countryName } from '../i18n.js'
import { countryOf } from '../core/where.js'

const props = defineProps({
  line: { type: Object, required: true },
  hasHttps: { type: Boolean, default: true },
  expanded: { type: Boolean, default: false }
})

const isOpen = ref(props.expanded)
const panelId = useId()

const SEVERE = new Set(['reputation', 'consent', 'https', 'fingerprinting', 'advMajor', 'advertising', 'social', 'cookies'])

const active = computed(() => props.line.points > 0)
const statusClass = computed(() => {
  if (props.line.key === 'https') return props.hasHttps ? 'ok' : 'bad'
  if (!active.value) return 'ok'
  return SEVERE.has(props.line.key) ? 'bad' : 'warn'
})
const status = computed(() => {
  const l = props.line
  if (l.key === 'https') return props.hasHttps ? t('status_secure') : t('status_points', l.points)
  if (l.key === 'reputation') return t('status_points', l.points)
  if (!l.points && !l.items.length) return t('status_none')
  return t('status_points_count', l.points, l.items.length)
})
const rule = computed(() => {
  const r = props.line.rule
  if (props.line.key === 'https') return t('rule_https', r.points)
  if (r.type === 'fixed') return t('rule_fixed', r.points)
  if (r.type === 'degressive') {
    return r.steps.length
      ? t('rule_degressive', r.steps.map(s => `−${s}`).join(', '), r.rest, r.max)
      : t('rule_flat', r.rest, r.max)
  }
  return ''
})

function notes(item) {
  const n = []
  if (item.owner) {
    n.push(item.owner)
    const country = countryOf(item.owner)
    if (country) n.push(countryName(country))
  }
  if (item.sameOwner) n.push(t('item_same_owner'))
  if (item.via === 'cname') n.push(t('item_via_cname'))
  if (item.cookieAfterRefusal) n.push(t('item_cookie_after_refusal'))
  if (item.observed) n.push(t('item_observed', item.observed.map(k => t(`behavior_${k}`)).join(', ')))
  if (item.firstParty) n.push(t('item_first_party'))
  if (item.securityProbable) n.push(t('item_security_probable'))
  if (item.unattributed) n.push(t('item_unattributed'))
  return n.join(' · ')
}

const WARNING = [['path', { d: 'm21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3' }], ['path', { d: 'M12 9v4' }], ['path', { d: 'M12 17h.01' }]]
const ICONS = {
  reputation: WARNING,
  consent: [['path', { d: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z' }], ['path', { d: 'm14.5 9.5-5 5m0-5 5 5' }]],
  https: [['rect', { width: 18, height: 11, x: 3, y: 11, rx: 2, ry: 2 }], ['path', { d: 'M7 11V7a5 5 0 0 1 10 0v4' }]],
  fingerprinting: [['path', { d: 'M3 7V5a2 2 0 0 1 2-2h2' }], ['path', { d: 'M17 3h2a2 2 0 0 1 2 2v2' }], ['path', { d: 'M21 17v2a2 2 0 0 1-2 2h-2' }], ['path', { d: 'M7 21H5a2 2 0 0 1-2-2v-2' }]],
  advMajor: WARNING,
  advertising: [['polygon', { points: '11 5 6 9 2 9 2 15 6 15 11 19 11 5' }], ['path', { d: 'M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07' }]],
  social: [['path', { d: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2' }], ['circle', { cx: 9, cy: 7, r: 4 }], ['path', { d: 'M22 21v-2a4 4 0 0 0-3-3.87' }], ['path', { d: 'M16 3.13a4 4 0 0 1 0 7.75' }]],
  analytics: [['line', { x1: 18, x2: 18, y1: 20, y2: 10 }], ['line', { x1: 12, x2: 12, y1: 20, y2: 4 }], ['line', { x1: 6, x2: 6, y1: 20, y2: 14 }]],
  marketing: [['rect', { width: 20, height: 16, x: 2, y: 4, rx: 2 }], ['path', { d: 'm22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7' }]],
  other: [['circle', { cx: 12, cy: 12, r: 10 }], ['path', { d: 'M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3' }], ['path', { d: 'M12 17h.01' }]],
  tagManagers: [['path', { d: 'M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z' }], ['path', { d: 'M7 7h.01' }]],
  cookies: [['path', { d: 'M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5' }], ['path', { d: 'M8.5 8.5v.01' }], ['path', { d: 'M16 15.5v.01' }], ['path', { d: 'M12 12v.01' }], ['path', { d: 'M11 17v.01' }], ['path', { d: 'M7 14v.01' }]]
}
</script>

<style scoped>
.penalty { border-radius: 6px; background: var(--zh-panel); }
.penalty-row {
  width: 100%; display: flex; align-items: center; gap: 10px; padding: 6px 8px;
  background: none; border: 0; border-radius: 6px; color: var(--zh-muted); font: inherit; text-align: left; cursor: pointer;
  transition: color 0.2s;
}
/* Ligne sans pénalité : atténuée par la couleur, pas par l'opacité (contraste lisible). */
.penalty.active .penalty-row, .penalty.open .penalty-row, .penalty-row:hover, .penalty-row:focus-visible { color: var(--zh-text); }
.penalty-row:focus-visible { outline: 2px solid var(--zh-focus); outline-offset: -2px; }
.penalty-icon { flex-shrink: 0; }
.penalty-name { flex: 1; font-size: 12px; }
.penalty-status { font-size: 11px; font-weight: 600; white-space: nowrap; }
.penalty-status.ok { color: var(--zh-ok-strong); }
.penalty-status.bad { color: var(--zh-score-intrusive); }
.penalty-status.warn { color: var(--zh-warn-strong); }
.chevron { flex-shrink: 0; color: var(--zh-dim); }
.panel { padding: 2px 10px 10px 34px; }
.panel-info { font-size: 11px; line-height: 1.5; color: var(--zh-muted); }
.panel-rule { font-size: 11px; line-height: 1.5; color: var(--zh-text); margin-top: 6px; }
.panel-items { list-style: none; margin-top: 8px; display: flex; flex-direction: column; gap: 3px; }
.panel-item { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 4px 8px; padding: 4px 8px; border-radius: 5px; background: var(--zh-bg); }
.who { flex: 1 1 150px; display: flex; flex-direction: column; min-width: 0; }
.domain { font-size: 11px; color: var(--zh-text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.owner { font-size: 11px; color: var(--zh-dim); }
.moment { font-size: 10px; padding: 1px 6px; border-radius: 8px; background: var(--zh-panel); color: var(--zh-muted); white-space: nowrap; }
.moment.before { background: var(--zh-warn-bg); color: var(--zh-warn-fg); }
.moment.refused { background: var(--zh-chip-major-bg); color: var(--zh-bad-fg); }
.pts { font-size: 11px; font-weight: 700; color: var(--zh-bad-strong); white-space: nowrap; }
.pts.zero { font-weight: 400; color: var(--zh-dim); }
@media (prefers-reduced-motion: reduce) { .penalty-row { transition: none; } }
</style>
