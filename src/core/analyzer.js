// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Logique d'analyse pure (sans API navigateur) : testable avec Vitest.
// Le service worker ne fait que relier ces fonctions aux événements.

import { getRootDomain, extractHostname, isAnalyzableUrl } from './domain.js'
import { classifyDomain } from './classify.js'
import { detectSst } from './sst.js'
import { PENALTIES, degressive, groupTrackers, scoreLabel } from './rules.js'

export const STATE_VERSION = 2

function emptyBreakdown() {
  return {
    reputation: 0, https: 0, cookies: 0, fingerprinting: 0,
    tagManagers: 0, advMajor: 0, advertising: 0, social: 0,
    analytics: 0, marketing: 0, other: 0
  }
}

/** Crée l'état d'une page, ou null si l'URL n'est pas analysable. */
export function createPageState(url, list) {
  if (!isAnalyzableUrl(url)) return null
  const hostname = extractHostname(url)
  if (!hostname) return null
  const domain = getRootDomain(hostname)
  const state = {
    v: STATE_VERSION,
    domain,
    score: 100,
    label: scoreLabel(100),
    breakdown: emptyBreakdown(),
    requests: {
      total: 0,
      thirdParty: 0,
      trackers: [],
      fingerprinters: [],
      tagManagers: [],
      cmps: [],
      cdns: [],
      unknown: []
    },
    cookieDomains: [],
    flags: {
      hasHTTPS: url.toLowerCase().startsWith('https://'),
      hasThirdPartyCookies: false
    },
    reputation: null,
    sstWarning: null
  }
  const rep = list.reputation?.[domain]
  if (rep) state.reputation = { domain, penalty: rep.penalty, reason: rep.reason }
  return rescore(state)
}

export function calculateScore(state) {
  const b = emptyBreakdown()
  if (state.reputation) b.reputation = state.reputation.penalty
  if (!state.flags.hasHTTPS) b.https = PENALTIES.https
  if (state.flags.hasThirdPartyCookies) b.cookies = PENALTIES.cookies
  if (state.requests.fingerprinters.length > 0) b.fingerprinting = PENALTIES.fingerprinting
  b.tagManagers = degressive(state.requests.tagManagers.length, PENALTIES.tagManagers)

  const g = groupTrackers(state.requests.trackers)
  b.advMajor    = degressive(g.advertising_major.length, PENALTIES.advMajor)
  b.advertising = degressive(g.advertising.length, PENALTIES.advertising)
  b.social      = degressive(g.social.length, PENALTIES.social)
  b.analytics   = degressive(g.analytics.length, PENALTIES.analytics)
  b.marketing   = degressive(g.marketing.length, PENALTIES.marketing)
  b.other       = degressive(g.other.length, PENALTIES.other)

  const lost = Object.values(b).reduce((a, n) => a + n, 0)
  return { score: Math.max(0, 100 - lost), breakdown: b }
}

function rescore(state) {
  const { score, breakdown } = calculateScore(state)
  state.score = score
  state.breakdown = breakdown
  state.label = scoreLabel(score)
  return state
}

function knownRoots(state) {
  const r = state.requests
  return new Set([
    ...r.trackers.map(t => t.domain),
    ...r.fingerprinters, ...r.tagManagers, ...r.cmps, ...r.cdns, ...r.unknown
  ])
}

/**
 * Enregistre une requête émise par la page. Modifie `state`.
 * @returns {boolean} true si l'affichage (score, listes, avertissements) a changé
 */
export function recordRequest(state, url, list) {
  const hostname = extractHostname(url)
  if (!hostname) return false
  const requestRoot = getRootDomain(hostname)
  state.requests.total++

  let changed = false
  if (!state.sstWarning) {
    const sst = detectSst({ url, hostname, requestRoot, pageDomain: state.domain })
    if (sst) { state.sstWarning = sst; changed = true }
  }

  if (requestRoot === state.domain) return changed
  state.requests.thirdParty++
  if (knownRoots(state).has(requestRoot)) return changed

  const c = classifyDomain(requestRoot, list)
  const r = state.requests
  switch (c.type) {
    case 'tracker':       r.trackers.push({ domain: requestRoot, category: c.category }); break
    case 'fingerprinter': r.fingerprinters.push(requestRoot); break
    case 'tag_manager':   r.tagManagers.push(requestRoot); break
    case 'cmp':           r.cmps.push(requestRoot); break
    case 'cdn':           r.cdns.push(requestRoot); break
    default:              r.unknown.push(requestRoot)
  }
  rescore(state)
  return true
}

/**
 * Enregistre les en-têtes de réponse. Un `Set-Cookie` venant d'un domaine tiers
 * (hors CDN et outils de consentement) déclenche la pénalité cookies.
 * @returns {boolean} true si l'état a changé
 */
export function recordResponseHeaders(state, url, headers) {
  if (!headers?.some(h => h.name?.toLowerCase() === 'set-cookie')) return false
  const root = getRootDomain(extractHostname(url))
  if (!root || root === state.domain) return false
  if (state.requests.cdns.includes(root) || state.requests.cmps.includes(root)) return false
  if (state.cookieDomains.includes(root)) return false
  state.cookieDomains.push(root)
  state.flags.hasThirdPartyCookies = true
  rescore(state)
  return true
}
