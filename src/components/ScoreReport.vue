<!--
  Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
  Licensed under the Apache License, Version 2.0
  https://www.apache.org/licenses/LICENSE-2.0
-->
<template>
  <div class="report">
      <!-- Score principal -->
      <div class="score-section">
        <div class="score-ring">
          <svg viewBox="0 0 100 100" class="ring-svg">
            <circle cx="50" cy="50" r="40" class="ring-bg"/>
            <circle
              cx="50" cy="50" r="40"
              class="ring-progress"
              :style="{
                strokeDasharray: `${2 * Math.PI * 40}`,
                strokeDashoffset: `${2 * Math.PI * 40 * (1 - state.score / 100)}`,
                stroke: scoreColor
              }"
            />
          </svg>
          <div class="score-inner">
            <span class="score-number">{{ state.score }}</span>
            <span class="score-max">/100</span>
          </div>
        </div>
        <div class="score-meta">
          <div class="score-label" :style="{ color: scoreColor }">{{ state.label }}</div>
          <div class="score-sub">{{ thirdPartyDomains }} domaines tiers · {{ state.requests.total }} requêtes</div>
          <div class="score-disclaimer"><em>Un indicateur, pas une certitude.</em></div>
          <!-- Server-side tagging warning -->
          <div v-if="state.sstWarning" class="sst-badge"
            @mouseenter="showSstTooltip = true" @mouseleave="showSstTooltip = false"
            tabindex="0" aria-label="Info : tracking server-side"
            @focus="showSstTooltip = true" @blur="showSstTooltip = false"
            @keydown.enter.prevent="showSstTooltip = true" @keydown.space.prevent="showSstTooltip = true">
            <span class="sst-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg></span>
            <span class="sst-label">Collecte server-side détectée</span>
            <div v-if="showSstTooltip" class="sst-tooltip">
              <strong>{{ state.sstWarning }}</strong> a été détecté sur ce site.<br><br>
              Ce type d'outil peut déclencher des trackers côté serveur ou via un sous-domaine du site (Google Analytics, pixels pub, Criteo…) de façon invisible pour le navigateur. Le score affiché peut être <strong>sous-estimé</strong> : la réalité privacy est probablement moins bonne.
            </div>
          </div>

          <!-- Réputation -->
          <div v-if="state.reputation" class="reputation-badge"
            @mouseenter="showRepTooltip = true" @mouseleave="showRepTooltip = false"
            tabindex="0" aria-label="Info : réputation du domaine"
            @focus="showRepTooltip = true" @blur="showRepTooltip = false"
            @keydown.enter.prevent="showRepTooltip = true" @keydown.space.prevent="showRepTooltip = true">
            <span class="rep-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg></span>
            <span class="rep-label">Réputation surveillée −{{ state.reputation.penalty }} pts</span>
            <div v-if="showRepTooltip" class="rep-tooltip">{{ state.reputation.reason }}</div>
          </div>
          <div v-if="state.requests.trackers.length > 0" class="score-breakdown">
            <span v-if="trackersByCategory.advertising_major?.length" class="breakdown-chip advertising_major">
              {{ trackersByCategory.advertising_major.length }} GAFAM
            </span>
            <span v-if="trackersByCategory.advertising.length" class="breakdown-chip advertising">
              {{ trackersByCategory.advertising.length }} pub
            </span>
            <span v-if="trackersByCategory.social.length" class="breakdown-chip social">
              {{ trackersByCategory.social.length }} social
            </span>
            <span v-if="trackersByCategory.analytics.length" class="breakdown-chip analytics">
              {{ trackersByCategory.analytics.length }} analytics
            </span>
            <span v-if="trackersByCategory.marketing.length" class="breakdown-chip marketing">
              {{ trackersByCategory.marketing.length }} CRM
            </span>
          </div>
        </div>
      </div>

      <!-- Détail pénalités -->
      <div class="section">
        <div class="section-title">Détail du score</div>
        <div class="penalties">

          <div v-if="state.reputation" class="penalty-row active reputation-row">
            <div class="penalty-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg></div>
            <div class="penalty-info">
              <span class="penalty-name">Réputation (first-party)</span>
              <span class="penalty-status bad">−{{ state.reputation.penalty }} pts</span>
            </div>
          </div>

          <div class="penalty-row" :class="{ active: !state.flags.hasHTTPS }">
            <div class="penalty-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></div>
            <div class="penalty-info">
              <span class="penalty-name">
                HTTPS
                <span class="info-btn" @mouseenter="showInfo('https', $event)" @mouseleave="activeInfo = null"
                  tabindex="0" aria-label="Info : HTTPS"
                  @focus="showInfo('https', $event)" @blur="activeInfo = null"
                  @keydown.enter.prevent="showInfo('https', $event)" @keydown.space.prevent="showInfo('https', $event)">ℹ</span>
                <div v-if="activeInfo === 'https'" class="info-tooltip" :class="{ 'tooltip-below': tooltipBelow }">{{ INFO['https'] }}</div>
              </span>
              <span class="penalty-status" :class="state.flags.hasHTTPS ? 'ok' : 'bad'">
                {{ state.flags.hasHTTPS ? 'Sécurisé' : `-${state.breakdown.https} pts` }}
              </span>
            </div>
          </div>

          <div class="penalty-row" :class="{ active: state.requests.fingerprinters.length > 0 }">
            <div class="penalty-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/></svg></div>
            <div class="penalty-info">
              <span class="penalty-name">
                Fingerprinting
                <span class="info-btn" @mouseenter="showInfo('fp', $event)" @mouseleave="activeInfo = null"
                  tabindex="0" aria-label="Info : fingerprinting"
                  @focus="showInfo('fp', $event)" @blur="activeInfo = null"
                  @keydown.enter.prevent="showInfo('fp', $event)" @keydown.space.prevent="showInfo('fp', $event)">ℹ</span>
                <div v-if="activeInfo === 'fp'" class="info-tooltip" :class="{ 'tooltip-below': tooltipBelow }">{{ INFO['fp'] }}</div>
              </span>
              <span class="penalty-status" :class="state.requests.fingerprinters.length === 0 ? 'ok' : 'bad'">
                {{ state.requests.fingerprinters.length === 0 ? 'Aucun' : `-${state.breakdown.fingerprinting} pts (${state.requests.fingerprinters.length})` }}
              </span>
            </div>
          </div>

          <div class="penalty-row" :class="{ active: (trackersByCategory.advertising_major?.length ?? 0) > 0 }">
            <div class="penalty-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg></div>
            <div class="penalty-info">
              <span class="penalty-name">
                GAFAM publicitaires
                <span class="info-btn" @mouseenter="showInfo('gafam', $event)" @mouseleave="activeInfo = null"
                  tabindex="0" aria-label="Info : GAFAM publicitaires"
                  @focus="showInfo('gafam', $event)" @blur="activeInfo = null"
                  @keydown.enter.prevent="showInfo('gafam', $event)" @keydown.space.prevent="showInfo('gafam', $event)">ℹ</span>
                <div v-if="activeInfo === 'gafam'" class="info-tooltip" :class="{ 'tooltip-below': tooltipBelow }">{{ INFO['gafam'] }}</div>
              </span>
              <span class="penalty-status" :class="(trackersByCategory.advertising_major?.length ?? 0) === 0 ? 'ok' : 'bad'">
                {{ (trackersByCategory.advertising_major?.length ?? 0) === 0 ? 'Aucun' : `-${state.breakdown.advMajor} pts (${trackersByCategory.advertising_major.length})` }}
              </span>
            </div>
          </div>

          <div class="penalty-row" :class="{ active: trackersByCategory.advertising.length > 0 }">
            <div class="penalty-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/></svg></div>
            <div class="penalty-info">
              <span class="penalty-name">
                Trackers pub
                <span class="info-btn" @mouseenter="showInfo('adv', $event)" @mouseleave="activeInfo = null"
                  tabindex="0" aria-label="Info : trackers pub"
                  @focus="showInfo('adv', $event)" @blur="activeInfo = null"
                  @keydown.enter.prevent="showInfo('adv', $event)" @keydown.space.prevent="showInfo('adv', $event)">ℹ</span>
                <div v-if="activeInfo === 'adv'" class="info-tooltip" :class="{ 'tooltip-below': tooltipBelow }">{{ INFO['adv'] }}</div>
              </span>
              <span class="penalty-status" :class="trackersByCategory.advertising.length === 0 ? 'ok' : 'bad'">
                {{ trackersByCategory.advertising.length === 0 ? 'Aucun' : `-${state.breakdown.advertising} pts (${trackersByCategory.advertising.length})` }}
              </span>
            </div>
          </div>

          <div class="penalty-row" :class="{ active: trackersByCategory.social.length > 0 }">
            <div class="penalty-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></div>
            <div class="penalty-info">
              <span class="penalty-name">
                Pixels sociaux
                <span class="info-btn" @mouseenter="showInfo('social', $event)" @mouseleave="activeInfo = null"
                  tabindex="0" aria-label="Info : pixels sociaux"
                  @focus="showInfo('social', $event)" @blur="activeInfo = null"
                  @keydown.enter.prevent="showInfo('social', $event)" @keydown.space.prevent="showInfo('social', $event)">ℹ</span>
                <div v-if="activeInfo === 'social'" class="info-tooltip" :class="{ 'tooltip-below': tooltipBelow }">{{ INFO['social'] }}</div>
              </span>
              <span class="penalty-status" :class="trackersByCategory.social.length === 0 ? 'ok' : 'bad'">
                {{ trackersByCategory.social.length === 0 ? 'Aucun' : `-${state.breakdown.social} pts (${trackersByCategory.social.length})` }}
              </span>
            </div>
          </div>

          <div class="penalty-row" :class="{ active: trackersByCategory.analytics.length > 0 }">
            <div class="penalty-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" x2="18" y1="20" y2="10"/><line x1="12" x2="12" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="14"/></svg></div>
            <div class="penalty-info">
              <span class="penalty-name">
                Analytics
                <span class="info-btn" @mouseenter="showInfo('analytics', $event)" @mouseleave="activeInfo = null"
                  tabindex="0" aria-label="Info : analytics"
                  @focus="showInfo('analytics', $event)" @blur="activeInfo = null"
                  @keydown.enter.prevent="showInfo('analytics', $event)" @keydown.space.prevent="showInfo('analytics', $event)">ℹ</span>
                <div v-if="activeInfo === 'analytics'" class="info-tooltip" :class="{ 'tooltip-below': tooltipBelow }">{{ INFO['analytics'] }}</div>
              </span>
              <span class="penalty-status" :class="trackersByCategory.analytics.length === 0 ? 'ok' : 'warn'">
                {{ trackersByCategory.analytics.length === 0 ? 'Aucun' : `-${state.breakdown.analytics} pts (${trackersByCategory.analytics.length})` }}
              </span>
            </div>
          </div>

          <div class="penalty-row" :class="{ active: trackersByCategory.marketing.length > 0 }">
            <div class="penalty-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg></div>
            <div class="penalty-info">
              <span class="penalty-name">
                Marketing / CRM
                <span class="info-btn" @mouseenter="showInfo('crm', $event)" @mouseleave="activeInfo = null"
                  tabindex="0" aria-label="Info : marketing / CRM"
                  @focus="showInfo('crm', $event)" @blur="activeInfo = null"
                  @keydown.enter.prevent="showInfo('crm', $event)" @keydown.space.prevent="showInfo('crm', $event)">ℹ</span>
                <div v-if="activeInfo === 'crm'" class="info-tooltip" :class="{ 'tooltip-below': tooltipBelow }">{{ INFO['crm'] }}</div>
              </span>
              <span class="penalty-status" :class="trackersByCategory.marketing.length === 0 ? 'ok' : 'warn'">
                {{ trackersByCategory.marketing.length === 0 ? 'Aucun' : `-${state.breakdown.marketing} pts (${trackersByCategory.marketing.length})` }}
              </span>
            </div>
          </div>

          <div v-if="trackersByCategory.other.length > 0" class="penalty-row active">
            <div class="penalty-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg></div>
            <div class="penalty-info">
              <span class="penalty-name">
                Autres trackers
                <span class="info-btn" @mouseenter="showInfo('other', $event)" @mouseleave="activeInfo = null"
                  tabindex="0" aria-label="Info : autres trackers"
                  @focus="showInfo('other', $event)" @blur="activeInfo = null"
                  @keydown.enter.prevent="showInfo('other', $event)" @keydown.space.prevent="showInfo('other', $event)">ℹ</span>
                <div v-if="activeInfo === 'other'" class="info-tooltip" :class="{ 'tooltip-below': tooltipBelow }">{{ INFO['other'] }}</div>
              </span>
              <span class="penalty-status warn">
                {{ `-${state.breakdown.other} pts (${trackersByCategory.other.length})` }}
              </span>
            </div>
          </div>

          <div class="penalty-row" :class="{ active: (state.requests.tagManagers || []).length > 0 }">
            <div class="penalty-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z"/><path d="M7 7h.01"/></svg></div>
            <div class="penalty-info">
              <span class="penalty-name">
                Tag managers
                <span class="info-btn" @mouseenter="showInfo('tms', $event)" @mouseleave="activeInfo = null"
                  tabindex="0" aria-label="Info : tag managers"
                  @focus="showInfo('tms', $event)" @blur="activeInfo = null"
                  @keydown.enter.prevent="showInfo('tms', $event)" @keydown.space.prevent="showInfo('tms', $event)">ℹ</span>
                <div v-if="activeInfo === 'tms'" class="info-tooltip" :class="{ 'tooltip-below': tooltipBelow }">{{ INFO['tms'] }}</div>
              </span>
              <span class="penalty-status" :class="(state.requests.tagManagers || []).length === 0 ? 'ok' : 'warn'">
                {{ (state.requests.tagManagers || []).length === 0 ? 'Aucun' : `-${state.breakdown.tagManagers} pts (${state.requests.tagManagers.length})` }}
              </span>
            </div>
          </div>

          <div class="penalty-row" :class="{ active: state.flags.hasThirdPartyCookies }">
            <div class="penalty-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5"/><path d="M8.5 8.5v.01"/><path d="M16 15.5v.01"/><path d="M12 12v.01"/><path d="M11 17v.01"/><path d="M7 14v.01"/></svg></div>
            <div class="penalty-info">
              <span class="penalty-name">
                Cookies tiers
                <span class="info-btn" @mouseenter="showInfo('cookies', $event)" @mouseleave="activeInfo = null"
                  tabindex="0" aria-label="Info : cookies tiers"
                  @focus="showInfo('cookies', $event)" @blur="activeInfo = null"
                  @keydown.enter.prevent="showInfo('cookies', $event)" @keydown.space.prevent="showInfo('cookies', $event)">ℹ</span>
                <div v-if="activeInfo === 'cookies'" class="info-tooltip" :class="{ 'tooltip-below': tooltipBelow }">{{ INFO['cookies'] }}</div>
              </span>
              <span class="penalty-status" :class="!state.flags.hasThirdPartyCookies ? 'ok' : 'bad'">
                {{ state.flags.hasThirdPartyCookies ? `-${state.breakdown.cookies} pts (${cookieDomains.length})` : 'Aucun' }}
              </span>
            </div>
          </div>

          <!-- CMP : neutre, informatif -->
          <div v-if="(state.requests.cmps || []).length > 0" class="penalty-row active cmp-row">
            <div class="penalty-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></div>
            <div class="penalty-info">
              <span class="penalty-name">Consentement (CMP)</span>
              <span class="penalty-status cmp">{{ state.requests.cmps.length }} détecté{{ state.requests.cmps.length > 1 ? 's' : '' }}</span>
            </div>
          </div>

        </div>
      </div>


      <!-- Trackers -->
      <div v-if="state.requests.trackers.length > 0" class="section">
        <div class="section-title">Trackers détectés</div>
        <div class="tracker-list">
          <div v-for="tracker in state.requests.trackers" :key="tracker.domain" class="tracker-item">
            <span class="tracker-who">
              <span class="tracker-domain">{{ tracker.domain }}</span>
              <span v-if="tracker.owner || tracker.via" class="tracker-owner">
                {{ tracker.owner }}<template v-if="tracker.sameOwner"> · même propriétaire que le site</template><template v-if="tracker.via === 'cname'"> · via un sous-domaine du site</template>
              </span>
            </span>
            <span class="tracker-category" :class="tracker.category">{{ categoryLabel(tracker.category) }}</span>
          </div>
        </div>
      </div>

      <!-- Cookies tiers -->
      <div v-if="cookieDomains.length > 0" class="section">
        <div class="section-title">Cookies tiers</div>
        <div class="tracker-list">
          <div v-for="domain in cookieDomains" :key="domain" class="tracker-item">
            <span class="tracker-domain">{{ domain }}</span>
            <span class="tracker-category cookie">Cookie</span>
          </div>
        </div>
      </div>

      <!-- Fingerprinting, tag managers -->
      <div v-for="group in namedGroups.filter(g => g.items.length > 0)" :key="group.key" class="section">
        <div class="section-title">{{ group.title }}</div>
        <div class="tracker-list">
          <div v-for="item in group.items" :key="item.domain" class="tracker-item">
            <span class="tracker-who">
              <span class="tracker-domain">{{ item.domain }}</span>
              <span v-if="item.owner" class="tracker-owner">{{ item.owner }}</span>
            </span>
            <span class="tracker-category" :class="group.badgeClass">{{ group.badge }}</span>
          </div>
        </div>
      </div>

      <!-- Listes neutres, repliées -->
      <div v-for="group in foldedGroups.filter(g => g.items.length > 0)" :key="group.key" class="section">
        <button class="collapse-btn" :aria-expanded="open[group.key]" @click="open[group.key] = !open[group.key]">
          {{ group.title }} ({{ group.items.length }})
          <svg v-if="open[group.key]" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15"/></svg>
          <svg v-else width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <p v-if="open[group.key] && group.hint" class="group-hint">{{ group.hint }}</p>
        <div v-if="open[group.key]" class="tracker-list">
          <div v-for="item in group.items" :key="item.domain ?? item" class="tracker-item" :class="group.itemClass">
            <span class="tracker-who">
              <span class="tracker-domain">{{ item.domain ?? item }}</span>
              <span v-if="item.owner" class="tracker-owner">{{ item.owner }}</span>
            </span>
            <span v-if="group.badge" class="tracker-category" :class="group.badgeClass">{{ group.badge }}</span>
          </div>
        </div>
      </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import { scoreColor as colorFor, groupTrackers, thirdPartyDomainCount } from '../core/rules.js'

const props = defineProps({
  state: { type: Object, required: true }
})

const open = reactive({ cmps: false, cdns: false, unknown: false })
const activeInfo = ref(null)
const tooltipBelow = ref(false)
function showInfo(key, event) {
  activeInfo.value = key
  if (event?.currentTarget) {
    tooltipBelow.value = event.currentTarget.getBoundingClientRect().top < 300
  }
}

const INFO = {
  https:      "Le protocole HTTPS chiffre les échanges entre votre navigateur et le site. Sans HTTPS, vos données transitent en clair sur le réseau.",
  fp:         "Le fingerprinting identifie votre navigateur de façon unique sans cookie, via des caractéristiques techniques (GPU, polices, résolution…). Très difficile à bloquer. Il sert aussi à la lutte anti-fraude et anti-bot : l'empreinte est prise quand même.",
  gafam:      "Pixels publicitaires des grandes plateformes (Google Ads, Amazon Ads, Meta, TikTok, Bing). Pénalité forte car ces acteurs croisent vos données avec des milliards d'autres profils.",
  adv:        "Trackers de réseaux publicitaires programmatiques : ils suivent vos visites sur des milliers de sites pour vous cibler avec des publicités.",
  other:      "Domaines reconnus comme pisteurs mais sans catégorie précise dans la liste (régies peu connues, télémétrie de plateformes…). Pénalité faible et plafonnée.",
  social:     "Pixels des réseaux sociaux (Facebook, Instagram, LinkedIn…). Même sans compte, ils trackent votre navigation et l'associent à votre profil si vous êtes connecté.",
  analytics:  "Scripts de mesure d'audience : ils analysent votre comportement sur le site (pages vues, durée, clics). Moins intrusifs que la pub, mais transmettent vos données à des tiers.",
  crm:        "Outils de marketing automation et CRM : ils tracent vos interactions pour déclencher des emails ciblés ou construire un profil commercial.",
  tms:        "Les tag managers (GTM, TagCommander…) sont des orchestrateurs : ils peuvent charger n'importe quel tracker. Pénalité modérée car l'impact dépend de ce qu'ils déclenchent.",
  cookies:    "Des domaines tiers (hors CDN et outils de consentement) ont tenté de déposer des cookies. Ces cookies peuvent servir à suivre votre navigation d'un site à l'autre, selon les réglages de votre navigateur.",
}
const showRepTooltip = ref(false)
const showSstTooltip = ref(false)

const scoreColor = computed(() => colorFor(props.state?.score))
const trackersByCategory = computed(() => groupTrackers(props.state?.requests.trackers))
const cookieDomains = computed(() => props.state.cookieDomains ?? [])
const thirdPartyDomains = computed(() => thirdPartyDomainCount(props.state))

const namedGroups = computed(() => [
  { key: 'fp', title: 'Fingerprinting détecté', items: props.state.requests.fingerprinters, badge: 'Fingerprint', badgeClass: 'fingerprinting' },
  { key: 'tms', title: 'Tag managers', items: props.state.requests.tagManagers, badge: 'TMS', badgeClass: 'tag_manager' }
])

const foldedGroups = computed(() => [
  { key: 'cmps', title: 'Outils de consentement', items: props.state.requests.cmps, badge: 'CMP', badgeClass: 'cmp-badge', itemClass: 'cmp-item' },
  { key: 'cdns', title: 'CDN et services neutres', items: props.state.requests.cdns, badge: 'Neutre', badgeClass: 'cdn', itemClass: 'neutral',
    hint: 'Hébergement, polices, paiement, contenus intégrés… Contactés par la page, mais sans pénalité.' },
  { key: 'unknown', title: 'Autres domaines tiers', items: props.state.requests.unknown, itemClass: 'neutral',
    hint: 'Domaines absents de la liste : ni classés, ni pénalisés. Cela ne veut pas dire qu’ils ne collectent rien.' }
])

function categoryLabel(cat) {
  return { analytics: 'Analytics', advertising: 'Pub', advertising_major: 'GAFAM', social: 'Social', marketing: 'CRM', other: 'Autre' }[cat] ?? cat
}

</script>

<style scoped>
.score-section {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px;
  border-bottom: 1px solid #1e293b;
  position: sticky;
  top: 0;
  z-index: 10;
  background: #0f172a;
}
.score-ring {
  position: relative;
  width: 80px;
  height: 80px;
  flex-shrink: 0;
}
.ring-svg {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}
.ring-bg { fill: none; stroke: #1e293b; stroke-width: 8; }
.ring-progress {
  fill: none;
  stroke-width: 8;
  stroke-linecap: round;
  transition: stroke-dashoffset 0.3s ease;
}
.score-inner {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
}
.score-number { font-size: 22px; font-weight: 700; line-height: 1; }
.score-max { font-size: 11px; color: #94a3b8; }
.score-meta { flex: 1; }
.score-label { font-size: 18px; font-weight: 700; margin-bottom: 4px; }
.score-sub { font-size: 11px; color: #94a3b8; margin-bottom: 4px; }
.score-disclaimer { font-size: 12px; color: #94a3b8; letter-spacing: 0.03em; font-style: italic; margin-bottom: 6px; }
.score-breakdown { display: flex; flex-wrap: wrap; gap: 4px; }
.breakdown-chip {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 10px;
  text-transform: uppercase;
}
.breakdown-chip.advertising_major { background: #450a0a; color: #fca5a5; border: 1px solid #7f1d1d; }
.breakdown-chip.advertising { background: #7f1d1d; color: #fecaca; }
.breakdown-chip.social { background: #14532d; color: #bbf7d0; }
.breakdown-chip.analytics { background: #1d4ed8; color: #bfdbfe; }
.breakdown-chip.marketing { background: #713f12; color: #fef3c7; }

.section {
  padding: 10px 16px;
  border-bottom: 1px solid #1e293b;
  overflow: visible;
}
.section-title {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #94a3b8;
  margin-bottom: 8px;
  font-weight: 600;
}
.penalties { display: flex; flex-direction: column; gap: 4px; overflow: visible; }
.penalty-row {
  overflow: visible;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 8px;
  border-radius: 6px;
  background: #1e293b;
  opacity: 0.4;
  transition: opacity 0.2s;
}
.penalty-row.active { opacity: 1; }
.penalty-row.cmp-row { border: 1px solid #0e4a6a; background: #0c2340; }
.penalty-icon { display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.penalty-info {
  flex: 1;
  display: flex;
  justify-content: space-between;
  align-items: center;
  overflow: visible;
}
.penalty-name {
  font-size: 12px;
  position: relative;
  display: flex;
  align-items: center;
  gap: 5px;
}
.info-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 13px;
  height: 13px;
  padding: 6px;
  margin: -6px;
  border-radius: 50%;
  background: #1e3a5f;
  color: #60a5fa;
  font-size: 8px;
  cursor: help;
  flex-shrink: 0;
  border: 1px solid #2a4a7f;
  transition: background 0.15s;
  font-family: serif;
  font-style: italic;
}
.info-btn:hover { background: #2a4a7f; }
.info-tooltip.tooltip-below { bottom: auto; top: calc(100% + 8px); }
.info-tooltip {
  position: absolute;
  bottom: calc(100% + 8px);
  left: 0;
  width: 230px;
  background: #1e293b;
  border: 1px solid #3d7aed;
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 11px;
  color: #cbd5e1;
  line-height: 1.6;
  z-index: 9999;
  pointer-events: none;
  box-shadow: 0 8px 24px rgba(0,0,0,0.8);
  font-weight: 400;
  opacity: 1 !important;
}
.penalty-status { font-size: 11px; font-weight: 600; }
.penalty-status.ok { color: #22c55e; }
.penalty-status.bad { color: #ef4444; }
.penalty-status.warn { color: #f59e0b; }
.penalty-status.cmp { color: #38bdf8; }

.tracker-list { display: flex; flex-direction: column; gap: 3px; }
.tracker-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 5px 8px;
  background: #1e293b;
  border-radius: 5px;
}
.tracker-item.neutral { opacity: 0.5; }
.tracker-item.cmp-item { background: #0c2340; border: 1px solid #0e4a6a; }
.tracker-domain { font-size: 11px; color: #94a3b8; }
.tracker-category {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding: 2px 6px;
  border-radius: 10px;
}
.tracker-category.analytics { background: #1d4ed8; color: #bfdbfe; }
.tracker-category.advertising_major { background: #450a0a; color: #fca5a5; border: 1px solid #7f1d1d; }
.tracker-category.advertising { background: #7f1d1d; color: #fecaca; }
.tracker-category.social { background: #14532d; color: #bbf7d0; }
.tracker-category.marketing { background: #713f12; color: #fef3c7; }
.tracker-category.other { background: #334155; color: #e2e8f0; }
.tracker-category.fingerprinting { background: #581c87; color: #e9d5ff; }
.tracker-category.cookie { background: #422006; color: #fde68a; }
.tracker-category.tag_manager { background: #1e3a5f; color: #93c5fd; }
.tracker-category.cdn { background: #164e63; color: #a5f3fc; }
.tracker-category.cmp-badge { background: #0e4a6a; color: #38bdf8; }

.collapse-btn {
  width: 100%;
  background: none;
  border: none;
  color: #64748b;
  font-size: 11px;
  text-align: left;
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  padding: 0;
  margin-bottom: 6px;
}
.collapse-btn:hover { color: #94a3b8; }
.tracker-who { display: flex; flex-direction: column; min-width: 0; }
.tracker-domain { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tracker-owner { font-size: 11px; color: #64748b; }
.group-hint { font-size: 11px; color: #94a3b8; margin: 4px 0 8px; line-height: 1.4; }
@media (prefers-reduced-motion: reduce) {
  .ring-progress { transition: none; }
}
</style>
