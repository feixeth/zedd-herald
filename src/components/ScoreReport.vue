<!--
  Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
  Licensed under the Apache License, Version 2.0
  https://www.apache.org/licenses/LICENSE-2.0
-->
<template>
  <div class="report" :class="{ wide }">
    <div class="score-section">
      <ScoreRing :score="state.score" :color="color" />
      <div class="score-meta">
        <div class="score-label" :style="{ color }">{{ state.label }}</div>
        <div class="score-sub">{{ tn('score_domains', domains) }} · {{ tn('score_requests', state.requests.total) }}</div>
        <div class="score-disclaimer">{{ t('score_disclaimer') }}</div>

        <div v-if="state.sstWarning || state.cname || beforeCount || observedKinds.length" class="badges">
          <InfoTip v-if="observedKinds.length" :text="t('observed_tooltip', observedKinds.map(k => t(`behavior_${k}`)).join(', '))" class="badge observed">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
            {{ t('observed_badge') }}
          </InfoTip>
          <InfoTip v-if="state.sstWarning" :text="t('sst_tooltip', state.sstWarning)" class="badge warn">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>
            {{ t('sst_badge') }}
          </InfoTip>
          <InfoTip v-if="state.cname" :text="t('cname_tooltip', state.cname)" class="badge warn">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
            {{ t('cname_badge') }}
          </InfoTip>
          <InfoTip v-if="beforeCount" :text="t('interaction_tooltip')" class="badge moment">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            {{ tn('interaction_before', beforeCount) }}
          </InfoTip>
        </div>

        <div v-if="chips.length" class="chips">
          <span v-for="c in chips" :key="c.key" class="chip" :class="c.key">{{ t(`chip_${c.key}`, c.count) }}</span>
        </div>
        <div v-if="seats.length" class="seats" :title="t('seats_hint')">
          {{ t('seats_label') }} {{ seats.map(s => `${countryName(s.country)} ${s.count}`).join(' · ') }}
        </div>
      </div>
    </div>

    <ConsentCard :state="state" />

    <div class="section">
      <h2 class="section-title">{{ t('section_score') }}</h2>
      <p v-if="!wide" class="section-hint">{{ t('section_score_hint') }}</p>
      <div class="penalties">
        <PenaltyRow v-for="line in lines" :key="line.key" :line="line" :has-https="state.flags.hasHTTPS" :expanded="wide && line.points > 0" />
        <div v-if="state.requests.cmps.length" class="cmp-row">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          <span class="cmp-name">{{ t('line_cmp') }}</span>
          <span class="cmp-status">{{ tn('status_cmp', state.requests.cmps.length) }}</span>
        </div>
      </div>
    </div>

    <DomainList :title="t('list_cmps')" :items="state.requests.cmps" :badge="t('badge_cmp')" badge-class="cmp-badge" item-class="cmp-item" :open="wide" />
    <DomainList :title="t('list_cdns')" :items="state.requests.cdns" :hint="t('list_cdns_hint')" :badge="t('badge_neutral')" badge-class="cdn" item-class="neutral" :open="wide" />
    <DomainList :title="t('list_unknown')" :items="state.requests.unknown" :hint="t('list_unknown_hint')" item-class="neutral" :open="wide" />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { scoreVar, groupTrackers, thirdPartyDomainCount } from '../core/rules.js'
import { explainScore, countBeforeInteraction } from '../core/explain.js'
import { t, tn, countryName } from '../i18n.js'
import { pageActors, byCountry } from '../core/where.js'
import ScoreRing from './ScoreRing.vue'
import PenaltyRow from './PenaltyRow.vue'
import DomainList from './DomainList.vue'
import InfoTip from './InfoTip.vue'
import ConsentCard from './ConsentCard.vue'

const props = defineProps({
  state: { type: Object, required: true },
  // Page large (rapport complet, impression) : lignes pénalisées et listes dépliées.
  wide: { type: Boolean, default: false }
})

const color = computed(() => scoreVar(props.state.score))
const domains = computed(() => thirdPartyDomainCount(props.state))
const beforeCount = computed(() => countBeforeInteraction(props.state))
// Techniques d'empreinte constatées (hors services neutres), dans un ordre fixe.
const observedKinds = computed(() => {
  const kinds = new Set((props.state.observed ?? []).filter(o => !o.neutral).flatMap(o => o.kinds))
  return ['canvas', 'webgl', 'audio', 'fonts'].filter(k => kinds.has(k))
})
const lines = computed(() => explainScore(props.state)
  .filter(l => l.key !== 'other' || l.points > 0 || l.items.length > 0))
// Pays du siège des acteurs de la page (propriétaire, sinon domaine).
const seats = computed(() => byCountry(pageActors(props.state)))
const chips = computed(() => {
  const g = groupTrackers(props.state.requests.trackers)
  return ['advertising_major', 'advertising', 'social', 'analytics', 'marketing']
    .map(key => ({ key, count: g[key].length }))
    .filter(c => c.count > 0)
})
</script>

<style scoped>
.score-section {
  display: flex; align-items: center; gap: 16px; padding: 16px;
  border-bottom: 1px solid var(--zh-border); position: sticky; top: 0; z-index: 10; background: var(--zh-bg);
}
.wide .score-section { position: static; }
.score-meta { flex: 1; min-width: 0; }
.score-label { font-size: 18px; font-weight: 700; margin-bottom: 4px; }
.score-sub { font-size: 11px; color: var(--zh-muted); margin-bottom: 4px; }
.score-disclaimer { font-size: 12px; color: var(--zh-muted); font-style: italic; margin-bottom: 6px; }
.badges { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; margin-bottom: 6px; }
.badge { font-size: 12px; font-weight: 500; }
.badge.warn { color: var(--zh-text); }
.badge.moment { color: var(--zh-warn-fg); }
.badge.observed { color: var(--zh-bad-fg); }
.chips { display: flex; flex-wrap: wrap; gap: 4px; }
.seats { font-size: 11px; color: var(--zh-muted); margin-top: 6px; }
.chip { font-size: 11px; font-weight: 700; padding: 2px 6px; border-radius: 10px; text-transform: uppercase; }
.chip.advertising_major { background: var(--zh-chip-major-bg); color: var(--zh-chip-major-fg); border: 1px solid var(--zh-chip-major-line); }
.chip.advertising { background: var(--zh-chip-adv-bg); color: var(--zh-chip-adv-fg); }
.chip.social { background: var(--zh-chip-social-bg); color: var(--zh-chip-social-fg); }
.chip.analytics { background: var(--zh-chip-analytics-bg); color: var(--zh-chip-analytics-fg); }
.chip.marketing { background: var(--zh-chip-marketing-bg); color: var(--zh-chip-marketing-fg); }

.section { padding: 10px 16px; border-bottom: 1px solid var(--zh-border); }
.section-title { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--zh-muted); font-weight: 600; margin-bottom: 4px; }
.section-hint { font-size: 11px; color: var(--zh-dim); margin-bottom: 8px; }
.penalties { display: flex; flex-direction: column; gap: 4px; margin-top: 6px; }
.cmp-row {
  display: flex; align-items: center; gap: 10px; padding: 6px 8px; border-radius: 6px;
  border: 1px solid var(--zh-cmp-line); background: var(--zh-cmp-bg);
}
.cmp-name { flex: 1; font-size: 12px; }
.cmp-status { font-size: 11px; font-weight: 600; color: var(--zh-cmp-fg); margin-right: 22px; }
.chip, .cmp-row { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
</style>
