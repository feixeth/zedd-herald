<!--
  Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
  Licensed under the Apache License, Version 2.0
  https://www.apache.org/licenses/LICENSE-2.0
-->
<template>
  <div class="score-ring" role="img" :aria-label="`${score}/100`">
    <svg viewBox="0 0 100 100" class="ring-svg" aria-hidden="true">
      <circle cx="50" cy="50" r="40" class="ring-bg" />
      <circle
        cx="50" cy="50" r="40" class="ring-progress"
        :style="{ strokeDasharray: `${C}`, strokeDashoffset: `${C * (1 - score / 100)}`, stroke: color }"
      />
    </svg>
    <div class="score-inner" aria-hidden="true">
      <span class="score-number">{{ score }}</span>
      <span class="score-max">/100</span>
    </div>
  </div>
</template>

<script setup>
defineProps({
  score: { type: Number, required: true },
  color: { type: String, required: true }
})
const C = 2 * Math.PI * 40
</script>

<style scoped>
.score-ring { position: relative; width: 80px; height: 80px; flex-shrink: 0; }
.ring-svg { width: 100%; height: 100%; transform: rotate(-90deg); }
.ring-bg { fill: none; stroke: var(--zh-panel); stroke-width: 8; }
.ring-progress { fill: none; stroke-width: 8; stroke-linecap: round; transition: stroke-dashoffset 0.3s ease; }
.score-inner { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.score-number { font-size: 22px; font-weight: 700; line-height: 1; }
.score-max { font-size: 11px; color: var(--zh-muted); }
@media (prefers-reduced-motion: reduce) { .ring-progress { transition: none; } }
</style>
