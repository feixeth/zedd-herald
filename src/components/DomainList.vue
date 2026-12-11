<!--
  Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
  Licensed under the Apache License, Version 2.0
  https://www.apache.org/licenses/LICENSE-2.0
-->
<template>
  <div v-if="items.length" class="section">
    <button type="button" class="collapse-btn" :aria-expanded="isOpen" @click="isOpen = !isOpen">
      <span>{{ title }} ({{ items.length }})</span>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polyline :points="isOpen ? '18 15 12 9 6 15' : '6 9 12 15 18 9'" />
      </svg>
    </button>
    <template v-if="isOpen">
      <p v-if="hint" class="group-hint">{{ hint }}</p>
      <ul class="domain-list">
        <li v-for="item in items" :key="item.domain ?? item" class="domain-item" :class="itemClass">
          <span class="who">
            <span class="domain">{{ item.domain ?? item }}</span>
            <span v-if="item.owner" class="owner">{{ item.owner }}</span>
          </span>
          <span v-if="badge" class="badge" :class="badgeClass">{{ badge }}</span>
        </li>
      </ul>
    </template>
  </div>
</template>

<script setup>
import { ref } from 'vue'

const props = defineProps({
  title: { type: String, required: true },
  items: { type: Array, required: true },
  hint: { type: String, default: '' },
  badge: { type: String, default: '' },
  badgeClass: { type: String, default: '' },
  itemClass: { type: String, default: '' },
  open: { type: Boolean, default: false }
})
const isOpen = ref(props.open)
</script>

<style scoped>
.section { padding: 10px 16px; border-bottom: 1px solid var(--zh-border); }
.collapse-btn {
  width: 100%; background: none; border: none; color: var(--zh-dim); font: inherit; font-size: 11px;
  text-align: left; cursor: pointer; display: flex; justify-content: space-between; align-items: center; padding: 0;
}
.collapse-btn:hover, .collapse-btn:focus-visible { color: var(--zh-muted); }
.group-hint { font-size: 11px; color: var(--zh-muted); margin: 6px 0 8px; line-height: 1.4; }
.domain-list { list-style: none; display: flex; flex-direction: column; gap: 3px; margin-top: 6px; }
.domain-item { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 5px 8px; background: var(--zh-panel); border-radius: 5px; }
.domain-item.neutral { color: var(--zh-muted); }
.domain-item.cmp-item { background: var(--zh-cmp-bg); border: 1px solid var(--zh-cmp-line); }
.who { display: flex; flex-direction: column; min-width: 0; }
.domain { font-size: 11px; color: var(--zh-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.owner { font-size: 11px; color: var(--zh-dim); }
.badge { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; padding: 2px 6px; border-radius: 10px; flex-shrink: 0; }
.badge.cdn { background: var(--zh-cdn-bg); color: var(--zh-cdn-fg); }
.badge.cmp-badge { background: var(--zh-cmp-line); color: var(--zh-cmp-fg); }
</style>
