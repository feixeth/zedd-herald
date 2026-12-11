// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Thème des pages : réglage « system » (suit le système), « light » ou « dark ».
// Le choix est recopié dans localStorage pour s'appliquer avant le premier
// rendu, sans éclair sombre sur une page claire.

import browser from 'webextension-polyfill'

export const THEMES = ['system', 'light', 'dark']
const CACHE = 'zh-theme'

export function resolveTheme(pref, prefersLight) {
  return pref === 'light' || pref === 'dark' ? pref : (prefersLight ? 'light' : 'dark')
}

export function initTheme(root = document.documentElement) {
  const mq = globalThis.matchMedia?.('(prefers-color-scheme: light)')
  let pref = 'system'
  try { pref = localStorage.getItem(CACHE) || 'system' } catch { /* stockage indisponible */ }
  const apply = () => { root.dataset.theme = resolveTheme(pref, !!mq?.matches) }
  const set = next => {
    pref = THEMES.includes(next) ? next : 'system'
    try { localStorage.setItem(CACHE, pref) } catch { /* idem */ }
    apply()
  }
  apply()
  mq?.addEventListener?.('change', apply)
  browser.storage.local.get('settings').then(r => set(r.settings?.theme)).catch(() => {})
  browser.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.settings) set(changes.settings.newValue?.theme)
  })
}
