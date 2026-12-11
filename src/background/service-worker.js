// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

import browser from 'webextension-polyfill'
import trackerList from '../lists/trackers.json'
import { createPageState, recordRequest, recordResponseHeaders, watchInteraction, recordInteraction, recordConsent, recordBehavior, CONSENT_DECISIONS, STATE_VERSION } from '../core/analyzer.js'
import { classifyRequest } from '../core/classify.js'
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
// Choix de consentement par site, pour les pages suivantes où le bandeau ne
// réapparaît pas. storage.session : en mémoire, effacé à la fermeture du navigateur.
const consentChoices = new Map()
const CONSENT_PREFIX = 'consent:'
const SAVE_DELAY_MS = 250

const hydrated = browser.storage.session.get(null)
  .then(all => {
    for (const [key, state] of Object.entries(all ?? {})) {
      if (key.startsWith(CONSENT_PREFIX)) {
        if (CONSENT_DECISIONS.includes(state?.decision)) consentChoices.set(key.slice(CONSENT_PREFIX.length), state)
        continue
      }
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
      const choice = !state.incognito && consentChoices.get(state.domain)
      if (choice) recordConsent(state, choice.decision, details.timeStamp, choice.cmp, 'remembered')
      tabStates.set(details.tabId, state)
    } else {
      tabStates.delete(details.tabId)
    }
    publish(details.tabId, state)
  })
})

// Première installation : page d'accueil (ce que l'extension fait et ne fait pas).
browser.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') browser.tabs.create({ url: browser.runtime.getURL('welcome/index.html') }).catch(() => {})
})

browser.tabs.onRemoved.addListener(tabId => {
  enqueue(() => {
    tabStates.delete(tabId)
    scheduleSave(tabId)
  })
})

// ─── CNAME sous Firefox ───────────────────────────────────────────────────────
// Firefox sait résoudre un nom (browser.dns) : un sous-domaine du site qui pointe
// vers un tracker est démasqué au-delà de la liste statique. Le navigateur a de
// toute façon résolu ce nom pour charger la ressource : rien de plus ne sort.
const IS_FIREFOX = import.meta.env.MODE === 'firefox'
const dynamicCnames = new Map()
const resolved = new Set()
const list = IS_FIREFOX ? { ...trackerList, dynamicCnames } : trackerList
const DNS_TIMEOUT_MS = 1500
const MAX_RESOLVED = 5000

async function revealCname(hostname, state) {
  if (!IS_FIREFOX || !browser.dns?.resolve || resolved.has(hostname)) return
  if (getRootDomain(hostname) !== state.domain || trackerList.cnames?.[hostname]) return
  if (resolved.size >= MAX_RESOLVED) { resolved.clear(); dynamicCnames.clear() }
  resolved.add(hostname)
  try {
    const answer = await Promise.race([
      browser.dns.resolve(hostname, ['canonical_name']),
      new Promise((_, reject) => setTimeout(() => reject(new Error('dns timeout')), DNS_TIMEOUT_MS))
    ])
    const canonical = answer?.canonicalName?.toLowerCase().replace(/\.$/, '')
    if (canonical && canonical !== hostname && getRootDomain(canonical) !== state.domain) dynamicCnames.set(hostname, canonical)
  } catch { /* nom introuvable, hors ligne… : rien à démasquer */ }
}

// ─── Requêtes ─────────────────────────────────────────────────────────────────
browser.webRequest.onBeforeRequest.addListener(
  details => {
    // La requête du document principal précède le chargement de la nouvelle page :
    // elle n'appartient pas à la page encore affichée (onCommitted repart de zéro).
    if (details.tabId < 0 || details.type === 'main_frame') return
    enqueue(async () => {
      const state = tabStates.get(details.tabId)
      if (!state) return
      if (IS_FIREFOX) await revealCname(extractHostname(details.url), state)
      if (recordRequest(state, details.url, list, details.timeStamp)) publish(details.tabId, state)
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
      if (state && recordResponseHeaders(state, details.url, details.responseHeaders, details.timeStamp)) publish(details.tabId, state)
    })
  },
  { urls: ['<all_urls>'] },
  headerOptions
)

// Google Funding Choices sert son bandeau depuis un sous-domaine de google.com.
const CONSENT_FRAME_HOSTS = ['fundingchoicesmessages.google.com']

function consentFrameAllowed(sender, state) {
  const hostname = extractHostname(sender.url)
  const root = getRootDomain(hostname)
  if (sender.frameId === 0) return root === state.domain
  if (root === state.domain || CONSENT_FRAME_HOSTS.includes(hostname)) return true
  return classifyRequest(hostname, sender.url, trackerList).type === 'cmp'
}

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
  // Clic « Refuser » ou « Accepter » dans un bandeau : depuis la page, ou depuis
  // un cadre du site ou d'un outil de consentement connu.
  if (message?.type === 'CONSENT_DECISION') {
    const tabId = sender.tab?.id
    if (tabId == null || !CONSENT_DECISIONS.includes(message.decision)) return
    enqueue(() => {
      const state = tabStates.get(tabId)
      if (!state || !consentFrameAllowed(sender, state)) return
      const cmp = typeof message.cmp === 'string' ? message.cmp : null
      if (!recordConsent(state, message.decision, Number(message.at), cmp)) return
      publish(tabId, state)
      if (state.incognito) return
      const choice = { decision: message.decision, ...(cmp && { cmp }) }
      consentChoices.set(state.domain, choice)
      browser.storage.session.set({ [CONSENT_PREFIX + state.domain]: choice }).catch(() => {})
    })
    return
  }
  // Technique d'empreinte repérée par l'observateur (src/content/behavior.js),
  // dans la page ou l'un de ses cadres.
  if (message?.type === 'BEHAVIOR') {
    const tabId = sender.tab?.id
    if (tabId == null || typeof message.kind !== 'string') return
    const src = typeof message.src === 'string' && /^https?:\/\//.test(message.src) ? message.src : ''
    enqueue(() => {
      const state = tabStates.get(tabId)
      // Message tardif d'une page précédente : le cadre principal doit être sur le site.
      if (!state || (sender.frameId === 0 && getRootDomain(extractHostname(sender.url)) !== state.domain)) return
      if (recordBehavior(state, message.kind, src, list, sender.url, Number(message.at))) publish(tabId, state)
    })
    return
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
