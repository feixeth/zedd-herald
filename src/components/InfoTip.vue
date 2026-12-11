<!--
  Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
  Licensed under the Apache License, Version 2.0
  https://www.apache.org/licenses/LICENSE-2.0
-->
<template>
  <span class="tip" @mouseenter="show" @mouseleave="open = false">
    <button
      ref="trigger" type="button" class="tip-trigger"
      :aria-describedby="open ? id : undefined" :aria-expanded="open"
      @click="open ? (open = false) : show()" @focus="show" @blur="open = false" @keydown.esc="open = false"
    >
      <slot />
    </button>
    <span v-if="open" :id="id" role="tooltip" class="tip-bubble" :class="{ right: alignRight }">{{ text }}</span>
  </span>
</template>

<script setup>
import { ref, useId } from 'vue'

defineProps({ text: { type: String, required: true } })

const id = useId()
const open = ref(false)
const alignRight = ref(false)
const trigger = ref(null)
const WIDTH = 240

function show() {
  const r = trigger.value?.getBoundingClientRect()
  alignRight.value = !!r && r.left + WIDTH > window.innerWidth - 8
  open.value = true
}
</script>

<style scoped>
.tip { position: relative; display: inline-flex; }
.tip-trigger {
  font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0;
  display: inline-flex; align-items: center; gap: 4px; cursor: help; text-align: left;
}
.tip-trigger:focus-visible { outline: 2px solid var(--zh-focus); outline-offset: 2px; border-radius: 4px; }
.tip-bubble {
  position: absolute; top: calc(100% + 6px); left: 0; z-index: 50; width: 240px;
  background: var(--zh-panel); border: 1px solid var(--zh-tip-line); border-radius: 8px; padding: 10px 12px;
  font-size: 11px; font-weight: 400; line-height: 1.55; color: var(--zh-text);
  box-shadow: 0 8px 24px var(--zh-shadow); pointer-events: none; white-space: normal;
}
.tip-bubble.right { left: auto; right: 0; }
</style>
