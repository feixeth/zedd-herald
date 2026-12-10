<!--
  Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
  Licensed under the Apache License, Version 2.0
  https://www.apache.org/licenses/LICENSE-2.0
-->
<template>
  <main class="page">
    <header class="head">
      <h1>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
        Analyser un fichier HAR
      </h1>
      <p class="lead">
        Exportez l'onglet Réseau des outils de développement (clic droit → « Enregistrer tout au format HAR »)
        et déposez le fichier ici. L'analyse se fait entièrement dans votre navigateur : le fichier n'est envoyé nulle part.
      </p>
    </header>

    <label
      class="drop"
      :class="{ over: dragging }"
      @dragover.prevent="dragging = true"
      @dragleave="dragging = false"
      @drop.prevent="onDrop"
    >
      <input type="file" accept=".har,application/json" class="sr-only" @change="onPick" />
      <span class="drop-main">{{ fileName || 'Déposer un fichier .har ou cliquer pour choisir' }}</span>
      <span class="drop-sub">Chrome, Edge ou Firefox · liste du {{ listVersion }}</span>
    </label>

    <p v-if="error" class="notice error" role="alert">{{ error }}</p>

    <section v-if="state" class="result" aria-live="polite">
      <div class="meta">
        <div class="meta-title">{{ capture.title || state.domain }}</div>
        <div class="meta-url">{{ capture.finalUrl }}</div>
      </div>
      <p v-if="capture.pageCount > 1" class="notice">
        Ce fichier contient {{ capture.pageCount }} pages : seule la première est analysée.
      </p>
      <p v-if="!capture.cookiesKnown" class="notice">
        Aucun en-tête <code>Set-Cookie</code> dans ce fichier. Les exports HAR « assainis » (Chrome, par défaut) les retirent :
        le critère « cookies tiers » n'a donc pas pu être évalué.
      </p>
      <div class="card">
        <ScoreReport :state="state" />
      </div>
    </section>

    <footer class="foot">
      ZeddHerald v{{ version }} · un miroir, pas un bloqueur.<br>
      Données de classement dérivées de la
      <a href="https://github.com/duckduckgo/tracker-blocklists" target="_blank" rel="noopener">DuckDuckGo Tracker Blocklist</a>
      (CC BY-NC-SA 4.0), avec des ajouts ZeddHerald.
    </footer>
  </main>
</template>

<script setup>
import { ref, shallowRef } from 'vue'
import browser from 'webextension-polyfill'
import trackerList from '../lists/trackers.json'
import { harToCapture, analyzeCapture } from '../core/replay.js'
import ScoreReport from '../components/ScoreReport.vue'

const MAX_BYTES = 200 * 1024 * 1024

const version = browser.runtime.getManifest().version
const listVersion = trackerList.meta?.version ?? '—'
const dragging = ref(false)
const fileName = ref('')
const error = ref('')
const capture = shallowRef(null)
const state = shallowRef(null)

async function analyze(file) {
  dragging.value = false
  error.value = ''
  state.value = null
  if (!file) return
  fileName.value = file.name
  if (file.size > MAX_BYTES) {
    error.value = 'Fichier trop volumineux (200 Mo maximum).'
    return
  }
  try {
    const har = JSON.parse(await file.text())
    const c = harToCapture(har)
    const s = analyzeCapture(c, trackerList)
    if (!s) throw new Error('La page de ce fichier n’est pas une page web analysable.')
    capture.value = c
    state.value = s
  } catch (e) {
    error.value = e instanceof SyntaxError ? 'Ce fichier n’est pas un JSON valide.' : e.message
  }
}

const onPick = e => analyze(e.target.files?.[0])
const onDrop = e => analyze(e.dataTransfer?.files?.[0])
</script>

<style scoped>
.page { max-width: 460px; margin: 0 auto; padding: 32px 16px 48px; }
.head h1 { display: flex; align-items: center; gap: 8px; font-size: 20px; color: #e2e8f0; margin-bottom: 8px; }
.lead { font-size: 13px; line-height: 1.55; color: #94a3b8; margin-bottom: 20px; }
.drop {
  display: flex; flex-direction: column; gap: 4px; align-items: center; text-align: center;
  padding: 28px 16px; border: 1.5px dashed #334155; border-radius: 10px; cursor: pointer;
  background: #111c33; transition: border-color 0.15s, background 0.15s;
}
.drop:hover, .drop.over, .drop:focus-within { border-color: #60a5fa; background: #13213d; }
.drop-main { font-size: 14px; font-weight: 600; color: #e2e8f0; word-break: break-all; }
.drop-sub { font-size: 12px; color: #94a3b8; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.notice { margin-top: 12px; font-size: 12px; line-height: 1.5; color: #fcd34d; background: #2a2210; border: 1px solid #4a3a12; padding: 8px 10px; border-radius: 8px; }
.notice.error { color: #fecaca; background: #2a1010; border-color: #5a1d1d; }
.result { margin-top: 20px; }
.meta { margin-bottom: 4px; }
.meta-title { font-size: 15px; font-weight: 600; }
.meta-url { font-size: 12px; color: #94a3b8; word-break: break-all; }
.card { margin-top: 12px; border: 1px solid #1e293b; border-radius: 10px; overflow: hidden; }
.foot { margin-top: 28px; text-align: center; font-size: 11px; line-height: 1.6; color: #94a3b8; }
.foot a { color: #60a5fa; }
code { font-size: 11px; }
@media (prefers-reduced-motion: reduce) { .drop { transition: none; } }
</style>
