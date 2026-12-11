// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Écriture du journal local (opt-in) dans storage.local. Rien n'est écrit tant
// que l'utilisateur ne l'a pas activé, ni pour les fenêtres de navigation privée.

import browser from 'webextension-polyfill'
import { DAY_PREFIX, DEFAULT_SETTINGS, dayKey, snapshot, mergeVisit, staleKeys, isRecorded } from '../core/journal.js'

const FLUSH_DELAY_MS = 2000

let settings = { ...DEFAULT_SETTINGS }
export const journalReady = browser.storage.local.get('settings')
  .then(r => { settings = { ...DEFAULT_SETTINGS, ...r.settings } })
  .catch(() => {})

browser.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes.settings) return
  settings = { ...DEFAULT_SETTINGS, ...changes.settings.newValue }
  if (!settings.journal) pending.clear()
  // Site exclu : ses écritures en attente sont abandonnées.
  for (const [key, p] of pending) if (settings.excluded?.includes(p.domain)) pending.delete(key)
})

const pending = new Map()
let timer = null
let writing = Promise.resolve()
let lastPrune = null

/** À appeler à chaque changement d'état d'un onglet. Modifie `state.journaled`. */
export function noteVisit(state) {
  if (!state || state.incognito || !state.startedAt) return
  if (!isRecorded(settings, state.domain, state.startedAt, Date.now())) return
  const day = dayKey(state.startedAt)
  const key = `${day}|${state.domain}`
  const p = pending.get(key) ?? { day, domain: state.domain, newVisits: 0 }
  if (!state.journaled) {
    state.journaled = true
    p.newVisits++
  }
  p.snap = snapshot(state)
  p.at = Date.now()
  pending.set(key, p)
  if (!timer) timer = setTimeout(() => { writing = writing.then(flush, flush) }, FLUSH_DELAY_MS)
}

/** Oublie les écritures en attente (journal vidé depuis la page « Mon journal »). */
export function dropPending() {
  pending.clear()
}

async function flush() {
  timer = null
  if (!pending.size) return
  const items = [...pending.values()]
  pending.clear()
  const keys = [...new Set(items.map(i => DAY_PREFIX + i.day))]
  const stored = await browser.storage.local.get(keys)
  for (const i of items) {
    const k = DAY_PREFIX + i.day
    stored[k] = mergeVisit(stored[k] ?? {}, i.domain, i.snap, i.at, i.newVisits)
  }
  await browser.storage.local.set(stored)

  const today = dayKey(Date.now())
  if (lastPrune !== today) {
    lastPrune = today
    const all = await browser.storage.local.get(null)
    const stale = staleKeys(Object.keys(all), settings.retentionDays, today)
    if (stale.length) await browser.storage.local.remove(stale)
  }
}
