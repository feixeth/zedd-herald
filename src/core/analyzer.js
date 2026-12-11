// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Logique d'analyse pure (sans API navigateur) : testable avec Vitest.
// Le service worker ne fait que relier ces fonctions aux événements.

import { getRootDomain, extractHostname, isAnalyzableUrl } from './domain.js'
import { classifyRequest, cnameTarget, ownerOf } from './classify.js'
import { detectSst } from './sst.js'
import { PENALTIES, degressive, groupTrackers, scoreLabel, penalizedAfterRefusal } from './rules.js'

export { thirdPartyDomainCount, loadedBeforeInteraction } from './rules.js'

export const STATE_VERSION = 6

export const CONSENT_DECISIONS = ['refuse', 'accept']

function emptyBreakdown() {
  return {
    reputation: 0, https: 0, cookies: 0, fingerprinting: 0,
    tagManagers: 0, advMajor: 0, advertising: 0, social: 0,
    analytics: 0, marketing: 0, other: 0, consent: 0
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
    listVersion: list.meta?.version ?? null,
    domain,
    owner: ownerOf(domain, list),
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
    sstWarning: null,
    // Domaine du tracker vers lequel pointe (CNAME) un sous-domaine du site.
    cname: null,
    // null : inconnu (fichier HAR) ; { at: null } : surveillé, pas encore d'interaction.
    interaction: null,
    // Choix dans le bandeau de cookies : { decision, at, source: 'click'|'remembered', cmp? }.
    consent: null,
    // Domaines tiers ayant déposé un cookie après votre refus.
    cookiesAfterRefusal: [],
    // Empreinte observée : { domain, kinds[], owner, at, firstParty?, neutral? } par script.
    observed: []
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
  if (state.requests.fingerprinters.length > 0 || state.observed?.some(o => !o.neutral)) b.fingerprinting = PENALTIES.fingerprinting
  b.tagManagers = degressive(state.requests.tagManagers.length, PENALTIES.tagManagers)

  const g = groupTrackers(state.requests.trackers)
  b.advMajor    = degressive(g.advertising_major.length, PENALTIES.advMajor)
  b.advertising = degressive(g.advertising.length, PENALTIES.advertising)
  b.social      = degressive(g.social.length, PENALTIES.social)
  b.analytics   = degressive(g.analytics.length, PENALTIES.analytics)
  b.marketing   = degressive(g.marketing.length, PENALTIES.marketing)
  b.other       = degressive(g.other.length, PENALTIES.other)
  if (state.requests.trackers.some(penalizedAfterRefusal)) b.consent = PENALTIES.consent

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

const TRACKING_LISTS = { tracker: 'trackers', fingerprinter: 'fingerprinters', tag_manager: 'tagManagers', cmp: 'cmps' }

function has(items, root) {
  return items.some(i => (typeof i === 'string' ? i : i.domain) === root)
}

function isTracked(state, root) {
  const r = state.requests
  return has(r.trackers, root) || has(r.fingerprinters, root) || has(r.tagManagers, root) || has(r.cmps, root)
}

function removeFrom(items, root) {
  const i = items.findIndex(x => (typeof x === 'string' ? x : x.domain) === root)
  if (i >= 0) items.splice(i, 1)
}

/** Commence à surveiller la première interaction (clic, touche) sur la page. */
export function watchInteraction(state) {
  if (!state.interaction) state.interaction = { at: null }
}

/**
 * Enregistre la première interaction de l'utilisateur avec la page.
 * @param {number} at horodatage (ms depuis l'epoch)
 * @returns {boolean} true si l'état a changé
 */
export function recordInteraction(state, at) {
  if (!state.interaction || state.interaction.at != null || !Number.isFinite(at)) return false
  state.interaction.at = at
  return true
}

/** Un refus était-il en vigueur à l'instant `at` ? */
function refusedAt(state, at) {
  const c = state.consent
  return c?.decision === 'refuse' && Number.isFinite(at) && at > c.at
}

function findTracked(state, root) {
  const r = state.requests
  for (const items of [r.trackers, r.fingerprinters, r.tagManagers]) {
    const item = items.find(i => i.domain === root)
    if (item) return item
  }
  return null
}

/**
 * Enregistre votre choix dans le bandeau de cookies. Un même choix répété garde
 * sa première heure ; un changement d'avis remplace le choix précédent.
 * @param {'refuse'|'accept'} decision
 * @param {number} at horodatage (ms depuis l'epoch)
 * @param {string|null} [cmp] outil de consentement reconnu
 * @param {'click'|'remembered'} [source] clic sur la page, ou choix déjà fait sur ce site
 * @returns {boolean} true si l'état a changé
 */
export function recordConsent(state, decision, at, cmp = null, source = 'click') {
  if (!CONSENT_DECISIONS.includes(decision) || !Number.isFinite(at)) return false
  if (state.consent?.decision === decision) return false
  state.consent = { decision, at, source }
  if (typeof cmp === 'string' && cmp) state.consent.cmp = cmp.slice(0, 40)
  rescore(state)
  return true
}

export const BEHAVIOR_KINDS = ['canvas', 'webgl', 'audio', 'fonts']

/**
 * Enregistre une technique d'empreinte observée sur la page.
 * Un script d'un service neutre (CDN, captcha, anti-robot) est signalé sans
 * pénalité : c'est probablement un outil de sécurité. Sans adresse de script
 * (pile masquée par le navigateur), un appel dans la page elle-même n'est pas
 * attribué au site : il est signalé comme non identifié, sans pénalité.
 * @param {string} kind canvas | webgl | audio | fonts
 * @param {string} scriptUrl adresse du script à l'origine de l'appel ('' si inconnue)
 * @param {string} frameUrl adresse du cadre où l'appel a eu lieu (à défaut de script)
 * @returns {boolean} true si l'état a changé
 */
export function recordBehavior(state, kind, scriptUrl, list, frameUrl, at) {
  if (!BEHAVIOR_KINDS.includes(kind)) return false
  const url = scriptUrl || frameUrl
  const hostname = extractHostname(url)
  if (!hostname) return false
  const root = getRootDomain(hostname)
  const unattributed = !scriptUrl && root === state.domain
  const known = state.observed.find(o => o.domain === root && !!o.unattributed === unattributed)
  if (known) {
    if (known.kinds.includes(kind)) return false
    known.kinds.push(kind)
    return true
  }
  const entry = { domain: root, kinds: [kind], owner: null }
  if (Number.isFinite(at)) entry.at = at
  if (unattributed) {
    entry.unattributed = true
    entry.neutral = true
  } else if (root === state.domain) {
    entry.firstParty = true
    entry.owner = state.owner
  } else {
    const c = classifyRequest(hostname, url, list)
    entry.owner = c.owner ?? null
    if (c.type === 'cdn' || c.type === 'cmp') entry.neutral = true
  }
  state.observed.push(entry)
  rescore(state)
  return true
}

/**
 * Enregistre une requête émise par la page. Modifie `state`.
 * Chaque domaine tiers n'est compté qu'une fois par catégorie de tracking ;
 * un domaine d'abord vu comme neutre (ex. google.com pour reCAPTCHA) peut
 * devenir un tracker si une requête ultérieure correspond à une règle.
 * @param {number} [at] horodatage de la requête (ms depuis l'epoch)
 * @returns {boolean} true si l'affichage (score, listes, avertissements) a changé
 */
export function recordRequest(state, url, list, at) {
  const hostname = extractHostname(url)
  if (!hostname) return false
  const requestRoot = getRootDomain(hostname)
  state.requests.total++

  let changed = false
  let root = requestRoot
  let classified = null

  // Sous-domaine du site pointant (CNAME) vers un tracker connu : de la collecte
  // tierce déguisée en first-party.
  const target = cnameTarget(hostname, list)
  if (target) {
    const c = classifyRequest(target, url.replace(hostname, target), list)
    if (c.type !== 'cdn' && c.type !== 'unknown') {
      classified = c
      root = getRootDomain(target)
      if (!state.cname) { state.cname = root; changed = true }
    }
  }

  if (!classified) {
    if (!state.sstWarning) {
      const sst = detectSst({ url, hostname, requestRoot, pageDomain: state.domain })
      if (sst) { state.sstWarning = sst; changed = true }
    }
    if (requestRoot === state.domain) return changed
  }

  state.requests.thirdParty++
  if (isTracked(state, root)) {
    // Déjà vu : seul compte un nouveau contact après votre refus.
    const known = findTracked(state, root)
    if (known && !known.afterRefusal && refusedAt(state, at)) {
      known.afterRefusal = true
      rescore(state)
      return true
    }
    return changed
  }

  const c = classified ?? classifyRequest(hostname, url, list)
  const r = state.requests

  if (c.type === 'unknown') {
    if (has(r.cdns, root) || r.unknown.includes(root)) return changed
    r.unknown.push(root)
    return true
  }

  const item = { domain: root, owner: c.owner ?? null }
  if (item.owner && item.owner === state.owner) item.sameOwner = true
  if (target && classified) item.via = 'cname'
  if (Number.isFinite(at)) item.at = at
  if (c.type !== 'cmp' && c.type !== 'cdn' && refusedAt(state, at)) item.afterRefusal = true

  if (c.type === 'cdn') {
    if (has(r.cdns, root)) return changed
    removeFrom(r.unknown, root)
    r.cdns.push(item)
    return true
  }

  removeFrom(r.cdns, root)
  removeFrom(r.unknown, root)
  if (c.type === 'tracker') item.category = c.category
  r[TRACKING_LISTS[c.type]].push(item)
  rescore(state)
  return true
}

/**
 * Enregistre les en-têtes de réponse. Un `Set-Cookie` venant d'un domaine tiers
 * (hors CDN et outils de consentement) déclenche la pénalité cookies.
 * @returns {boolean} true si l'état a changé
 */
export function recordResponseHeaders(state, url, headers, at) {
  if (!headers?.some(h => h.name?.toLowerCase() === 'set-cookie')) return false
  const root = getRootDomain(extractHostname(url))
  if (!root || root === state.domain) return false
  if (has(state.requests.cdns, root) || has(state.requests.cmps, root)) return false
  let changed = false
  if (refusedAt(state, at) && !state.cookiesAfterRefusal.includes(root)) {
    state.cookiesAfterRefusal.push(root)
    changed = true
  }
  if (state.cookieDomains.includes(root)) return changed
  state.cookieDomains.push(root)
  state.flags.hasThirdPartyCookies = true
  rescore(state)
  return true
}
