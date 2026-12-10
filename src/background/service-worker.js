// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

import browser from 'webextension-polyfill'
import trackerList from '../lists/trackers.json'
import { createPageState, recordRequest, recordResponseHeaders, watchInteraction, recordInteraction, STATE_VERSION } from '../core/analyzer.js'
import { extractHostname, getRootDomain } from '../core/domain.js'
import { journalReady, noteVisit, dropPending } from './journal.js'
import { scoreColor } from '../core/rules.js'

// ─── État par onglet ──────────────────────────────────────────────────────────
// En MV3, le service worker (Chrome) ou l'event page (Firefox) est arrêté après
// une période d'inactivité : tout ce qui est en mémoire disparaît. On garde une
// copie dans storage.session (mémoire du navigateur, jamais écrite sur disque,
// effacée à la fermeture du navigateur) et on la recharge au réveil.

const tabStates = new Map()
const KEY_PREFIX = 'tab:'
const SAVE_DELAY_MS = 250

const hydrated = browser.storage.session.get(null)
  .then(all => {
    for (const [key, state] of Object.entries(all ?? {})) {
      if (!key.startsWith(KEY_PREFIX) || state?.v !== STATE_VERSION) continue
      const tabId = Number(key.slice(KEY_PREFIX.length))
      if (!tabStates.has(tabId)) tabStates.set(tabId, state)
    }
  })
  .catch(err => console.warn('[ZH] Restauration impossible :', err))

// Tous les événements passent par une file unique : elle attend la restauration
// et garantit que les requêtes sont traitées dans l'ordre d'arrivée.
let queue = Promise.all([hydrated, journalReady])
function enqueue(task) {
  queue = queue.then(task).catch(err => console.error('[ZH]', err))
  return queue
}

const pendingSaves = new Set()
let saveTimer = null
function scheduleSave(tabId) {
  pendingSaves.add(tabId)
  if (saveTimer) return
  saveTimer = setTimeout(flushSaves, SAVE_DELAY_MS)
}
function flushSaves() {
  saveTimer = null
  const toSet = {}
  const toRemove = []
  for (const tabId of pendingSaves) {
    const state = tabStates.get(tabId)
    if (state) toSet[KEY_PREFIX + tabId] = state
    else toRemove.push(KEY_PREFIX + tabId)
  }
  pendingSaves.clear()
  if (Object.keys(toSet).length) browser.storage.session.set(toSet).catch(() => {})
  if (toRemove.length) browser.storage.session.remove(toRemove).catch(() => {})
}

// ─── Sorties : badge et popup ─────────────────────────────────────────────────
async function updateBadge(tabId, state) {
  try {
    await browser.action.setBadgeText({ text: state ? String(state.score) : '', tabId })
    if (state) await browser.action.setBadgeBackgroundColor({ color: scoreColor(state.score), tabId })
  } catch { /* onglet fermé entre-temps */ }
}

function publish(tabId, state) {
  noteVisit(state) // journal local, si activé : avant la sauvegarde (state.journaled)
  scheduleSave(tabId)
  updateBadge(tabId, state)
  browser.runtime.sendMessage({ type: 'STATE_UPDATE', tabId, state }).catch(() => {
    // Aucune popup ouverte : normal.
  })
}

// ─── Navigation ───────────────────────────────────────────────────────────────
// Seul un chargement de document (onCommitted, cadre principal) remet l'analyse
// à zéro. Les navigations internes d'une SPA (pushState) ne la réinitialisent
// pas : les trackers déjà chargés restent actifs sur la page.
browser.webNavigation.onCommitted.addListener(details => {
  if (details.frameId !== 0) return
  enqueue(async () => {
    const state = createPageState(details.url, trackerList)
    if (state) {
      state.startedAt = details.timeStamp
      // Navigation privée : jamais de journal (le champ incognito ne demande pas la permission "tabs").
      // Si l'onglet est introuvable (préchargement…), on ne journalise pas.
      const tab = await browser.tabs.get(details.tabId).catch(() => null)
      state.incognito = tab ? tab.incognito : true
      tabStates.set(details.tabId, state)
    } else {
      tabStates.delete(details.tabId)
    }
    publish(details.tabId, state)
  })
})

browser.tabs.onRemoved.addListener(tabId => {
  enqueue(() => {
    tabStates.delete(tabId)
    scheduleSave(tabId)
  })
})

// ─── Requêtes ─────────────────────────────────────────────────────────────────
browser.webRequest.onBeforeRequest.addListener(
  details => {
    // La requête du document principal précède le chargement de la nouvelle page :
    // elle n'appartient pas à la page encore affichée (onCommitted repart de zéro).
    if (details.tabId < 0 || details.type === 'main_frame') return
    enqueue(() => {
      const state = tabStates.get(details.tabId)
      if (!state) return
      if (recordRequest(state, details.url, trackerList, details.timeStamp)) publish(details.tabId, state)
      else scheduleSave(details.tabId) // compteurs seulement : pas de badge ni de message
    })
  },
  { urls: ['<all_urls>'] }
)

// Chrome ne transmet pas l'en-tête Set-Cookie sans 'extraHeaders' (depuis
// Chrome 72). Firefox le transmet toujours et refuse cette option.
const headerOptions = import.meta.env.MODE === 'firefox'
  ? ['responseHeaders']
  : ['responseHeaders', 'extraHeaders']

browser.webRequest.onHeadersReceived.addListener(
  details => {
    if (details.tabId < 0 || !details.responseHeaders) return
    enqueue(() => {
      const state = tabStates.get(details.tabId)
      if (state && recordResponseHeaders(state, details.url, details.responseHeaders)) publish(details.tabId, state)
    })
  },
  { urls: ['<all_urls>'] },
  headerOptions
)

// ─── Messages ─────────────────────────────────────────────────────────────────
// Popup et page de rapport : GET_STATE. Script de page (src/content) :
// WATCH_INTERACTION au chargement, FIRST_INTERACTION au premier clic ou touche.
browser.runtime.onMessage.addListener((message, sender) => {
  if (sender.id !== browser.runtime.id) return
  if (message?.type === 'GET_STATE' && Number.isInteger(message.tabId)) {
    return enqueue(() => tabStates.get(message.tabId) ?? null)
  }
  // Page « Mon journal » : le journal vient d'être vidé, ne pas réécrire l'attente.
  if (message?.type === 'JOURNAL_DROP_PENDING' && sender.url?.startsWith(browser.runtime.getURL(''))) {
    dropPending()
    return Promise.resolve(true)
  }
  if (message?.type === 'WATCH_INTERACTION' || message?.type === 'FIRST_INTERACTION') {
    const tabId = sender.tab?.id
    if (tabId == null || sender.frameId !== 0) return
    enqueue(() => {
      const state = tabStates.get(tabId)
      // Message tardif d'une page précédente de l'onglet : ignoré.
      if (!state || getRootDomain(extractHostname(sender.url)) !== state.domain) return
      if (message.type === 'WATCH_INTERACTION') {
        if (state.interaction) return
        watchInteraction(state)
        publish(tabId, state)
      } else if (recordInteraction(state, Number(message.at))) {
        publish(tabId, state)
      }
    })
  }
})
