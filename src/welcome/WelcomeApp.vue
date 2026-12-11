<!--
  Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
  Licensed under the Apache License, Version 2.0
  https://www.apache.org/licenses/LICENSE-2.0
-->
<template>
  <main class="page">
    <header class="head">
      <h1>
        <BrandMark :height="28" />
        {{ t('welcome_title') }}
      </h1>
      <p class="lead">{{ t('welcome_lead') }}</p>
    </header>

    <section class="cards">
      <article v-for="c in CARDS" :key="c" class="card">
        <h2>{{ t(`welcome_${c}_title`) }}</h2>
        <p>{{ t(`welcome_${c}_body`) }}</p>
      </article>
    </section>

    <section class="card journal">
      <div>
        <h2>{{ t('welcome_journal_title') }}</h2>
        <p>{{ t('welcome_journal_body') }}</p>
      </div>
      <button v-if="!journalOn" type="button" class="btn primary" @click="enableJournal">{{ t('journal_enable') }}</button>
      <p v-else class="done" role="status">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
        {{ t('welcome_journal_on') }}
      </p>
    </section>

    <section class="card">
      <h2>{{ t('welcome_start_title') }}</h2>
      <ol class="steps">
        <li>{{ t('welcome_start_pin') }}</li>
        <li>{{ t('welcome_start_open') }}</li>
        <li>{{ t('welcome_start_reload') }}</li>
      </ol>
    </section>

    <section class="card">
      <h2>{{ t('welcome_not_title') }}</h2>
      <ul class="not">
        <li>{{ t('welcome_not_block') }}</li>
        <li>{{ t('welcome_not_law') }}</li>
        <li>{{ t('welcome_not_server') }}</li>
      </ul>
    </section>

    <nav class="links" :aria-label="t('welcome_links')">
      <a :href="url('docs/methodologie.html')" target="_blank" rel="noopener">{{ t('welcome_link_method') }}</a>
      <a :href="url('docs/politique-confidentialite.html')" target="_blank" rel="noopener">{{ t('welcome_link_privacy') }}</a>
      <a :href="url('journal/index.html')">{{ t('footer_journal') }}</a>
    </nav>
    <p v-if="lang !== 'fr'" class="hint">{{ t('welcome_docs_french') }}</p>

    <footer class="foot">{{ t('report_footer', version) }}
      <p class="by"><a href="https://zedd.fr" target="_blank" rel="noopener">{{ t('made_by') }} <BrandMark variant="zedd" :height="11" label="ZEDD" /></a></p>
    </footer>
  </main>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import browser from 'webextension-polyfill'
import { t, lang } from '../i18n.js'
import { DEFAULT_SETTINGS } from '../core/journal.js'
import BrandMark from '../components/BrandMark.vue'

const CARDS = ['mirror', 'local', 'explain']
const version = browser.runtime.getManifest().version
const journalOn = ref(false)
const url = path => browser.runtime.getURL(path)

document.title = `ZeddHerald · ${t('welcome_title')}`

async function enableJournal() {
  const { settings } = await browser.storage.local.get('settings')
  await browser.storage.local.set({ settings: { ...DEFAULT_SETTINGS, ...settings, journal: true } })
  journalOn.value = true
}

onMounted(async () => {
  const { settings } = await browser.storage.local.get('settings')
  journalOn.value = !!settings?.journal
})
</script>

<style scoped>
.page { max-width: 760px; margin: 0 auto; padding: 40px 16px 48px; }
.head h1 { display: flex; align-items: center; gap: 12px; font-size: 26px; margin-bottom: 10px; }
.lead { font-size: 15px; line-height: 1.6; color: var(--zh-muted); max-width: 60ch; margin-bottom: 20px; }
.cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; }
.cards .card { margin-top: 0; }
.card { background: var(--zh-panel); border-radius: 10px; padding: 16px; margin-top: 12px; }
h2 { font-size: 14px; margin-bottom: 6px; }
.card p, .steps, .not { font-size: 13px; line-height: 1.6; color: var(--zh-muted); }
.journal { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.journal > div { flex: 1 1 320px; }
.steps, .not { padding-left: 20px; display: flex; flex-direction: column; gap: 4px; }
.done { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; color: var(--zh-ok-fg); }
.btn {
  font: inherit; font-size: 13px; font-weight: 600; color: var(--zh-text); background: var(--zh-bg);
  border: 1px solid var(--zh-line); border-radius: 6px; padding: 8px 14px; cursor: pointer;
}
.btn.primary { background: var(--zh-accent); border-color: var(--zh-accent); color: var(--zh-accent-text); }
.btn:focus-visible, .links a:focus-visible { outline: 2px solid var(--zh-focus); outline-offset: 2px; }
.links { display: flex; flex-wrap: wrap; gap: 18px; margin-top: 20px; font-size: 13px; }
.hint { font-size: 11px; color: var(--zh-dim); margin-top: 6px; }
.foot { margin-top: 32px; text-align: center; font-size: 11px; color: var(--zh-dim); }
.by { margin-top: 10px; }
.by a { display: inline-flex; align-items: center; gap: 6px; color: var(--zh-dim); text-decoration: none; font-size: 11px; }
.by a:hover { color: var(--zh-text); }
.by a:focus-visible { outline: 2px solid var(--zh-focus); outline-offset: 2px; border-radius: 3px; }
</style>
