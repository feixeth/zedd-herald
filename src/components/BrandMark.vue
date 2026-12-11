<!--
  Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
  Licensed under the Apache License, Version 2.0
  https://www.apache.org/licenses/LICENSE-2.0
-->
<template>
  <svg
    class="brand" :viewBox="logo.viewBox" :height="height" :width="width"
    v-bind="label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' }" focusable="false"
  >
    <path v-for="d in logo.accent" :key="d" class="accent" :d="d" />
    <path v-for="d in logo.body" :key="d" class="body" :d="d" />
  </svg>
</template>

<script setup>
import { computed } from 'vue'
import { Z_MARK, ZEDD_LOGO } from '../brand.js'

// variant « z » : symbole de l'extension ; « zedd » : signature complète.
const props = defineProps({
  variant: { type: String, default: 'z' },
  height: { type: Number, default: 20 },
  label: { type: String, default: '' }
})
const logo = computed(() => (props.variant === 'zedd' ? ZEDD_LOGO : Z_MARK))
const width = computed(() => {
  const [, , w, h] = logo.value.viewBox.split(' ').map(Number)
  return Math.round(props.height * w / h * 100) / 100
})
</script>

<style scoped>
.brand { display: inline-block; flex-shrink: 0; vertical-align: middle; }
.accent { fill: var(--zh-brand-accent); }
.body { fill: currentColor; }
</style>
