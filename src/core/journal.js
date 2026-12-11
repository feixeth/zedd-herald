// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Journal local (opt-in) : une ligne par site et par jour. Jamais d'URL
// complète : seulement le domaine visité, le score et les acteurs présents.
// Logique pure ; le stockage (storage.local) est dans src/background/journal.js.
//
// Format d'un jour (clé « j:AAAA-MM-JJ ») :
//   { "<domaine>": { n, s, m, t, a, c, f, k, h, b } }
//   n visites · s dernier score · m pire score · t dernière mise à jour (ms)
//   a acteurs (propriétaire, sinon domaine du tracker) · c trackers par catégorie
//   f fingerprinting · k cookies tiers · h collecte cachée (SST ou CNAME)
//   b trackers chargés avant la première interaction (max)
//   d cookies refusés dans le bandeau · r refus ignoré (trackers pénalisés contactés après)

import { groupTrackers, LEVELS } from './rules.js'
import { countBeforeInteraction, consentSummary } from './explain.js'

export const DAY_PREFIX = 'j:'
export const RETENTION_CHOICES = [30, 90, 365]
// excluded : sites jamais notés · pausedFrom/pausedUntil : pause en cours (ms)
export const DEFAULT_SETTINGS = { journal: false, retentionDays: 90, excluded: [], pausedFrom: 0, pausedUntil: 0, theme: 'system' }
export const PAUSE_CHOICES = ['hour', 'day']
export const NEW_ACTORS_DAYS = 7
export const EXPORT_FORMAT = 'zeddherald-journal'
export const EXPORT_VERSION = 1
export const CATEGORIES = ['advertising_major', 'advertising', 'social', 'analytics', 'marketing', 'other']

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/
const DOMAIN_RE = /^[a-z0-9_-]+(\.[a-z0-9_-]+)*$/
const MAX_DAYS = 3660
const MAX_DOMAINS_PER_DAY = 5000
const MAX_ACTORS = 300
const CLEAN_MIN = LEVELS[0].min
const FLAGS = ['f', 'k', 'h', 'd', 'r']

const pad = n => String(n).padStart(2, '0')

/** Jour local AAAA-MM-JJ d'un horodatage. */
export function dayKey(ms) {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Jour local situé `n` jours avant `day`. */
export function shiftDay(day, n) {
  const [y, m, d] = day.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d - n, 12).getTime())
}

/** Résumé d'une page pour le journal. */
export function snapshot(state) {
  const r = state.requests
  const g = groupTrackers(r.trackers)
  const actors = new Set()
  for (const i of [...r.trackers, ...r.fingerprinters, ...r.tagManagers]) actors.add(i.owner || i.domain)
  const observed = (state.observed ?? []).filter(o => !o.neutral)
  for (const o of observed) if (!o.firstParty) actors.add(o.owner || o.domain)
  const c = {}
  for (const k of CATEGORIES) if (g[k].length) c[k] = g[k].length
  const snap = { s: state.score, a: [...actors].sort(), c }
  if (r.fingerprinters.length || observed.length) snap.f = 1
  if (state.flags.hasThirdPartyCookies) snap.k = 1
  if (state.sstWarning || state.cname) snap.h = 1
  const before = countBeforeInteraction(state)
  if (before) snap.b = before
  const consent = consentSummary(state)
  if (consent?.decision === 'refuse') {
    snap.d = 1
    if (consent.ignored) snap.r = 1
  }
  return snap
}

/**
 * Fusionne une observation dans l'entrée (domaine, jour). Ne modifie pas `day`.
 * @param {number} newVisits visites nouvelles à compter (0 pour une simple mise à jour)
 */
export function mergeVisit(day, domain, snap, at, newVisits) {
  const prev = day[domain]
  const e = {
    n: (prev?.n ?? 0) + newVisits,
    s: snap.s,
    m: Math.min(prev?.m ?? snap.s, snap.s),
    t: at,
    a: [...new Set([...(prev?.a ?? []), ...snap.a])].sort(),
    c: { ...(prev?.c ?? {}) }
  }
  for (const [k, v] of Object.entries(snap.c)) e.c[k] = Math.max(e.c[k] ?? 0, v)
  for (const flag of FLAGS) if (prev?.[flag] || snap[flag]) e[flag] = 1
  const b = Math.max(prev?.b ?? 0, snap.b ?? 0)
  if (b) e.b = b
  if (e.n === 0) e.n = 1
  return { ...day, [domain]: e }
}

/** Jours (clés de stockage) à supprimer pour respecter la durée de conservation. */
export function staleKeys(keys, retentionDays, today) {
  const oldest = shiftDay(today, retentionDays - 1)
  return keys.filter(k => k.startsWith(DAY_PREFIX) && k.slice(DAY_PREFIX.length) < oldest)
}

/** Extrait les jours d'un objet de stockage { "j:AAAA-MM-JJ": {...} }. */
export function daysFromStorage(all) {
  const days = {}
  for (const [k, v] of Object.entries(all ?? {})) {
    if (k.startsWith(DAY_PREFIX) && DAY_RE.test(k.slice(DAY_PREFIX.length))) days[k.slice(DAY_PREFIX.length)] = v
  }
  return days
}

/** Fin d'une pause : dans une heure, ou à minuit (heure locale). */
export function pauseEnd(choice, now) {
  if (choice === 'hour') return now + 3600000
  const d = new Date(now)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime()
}

export function isPaused(settings, now) {
  return now < (settings.pausedUntil || 0)
}

/**
 * Une visite est-elle notée ? Journal activé, site non exclu, et ni la visite
 * ni le moment présent dans une pause.
 */
export function isRecorded(settings, domain, startedAt, now) {
  if (!settings.journal || isPaused(settings, now)) return false
  if (startedAt >= (settings.pausedFrom || 0) && startedAt < (settings.pausedUntil || 0)) return false
  return !(settings.excluded ?? []).includes(domain)
}

/** Domaine accepté dans la liste d'exclusion (minuscules, sans www.), ou null. */
export function normalizeExcluded(input) {
  const d = String(input ?? '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[/:?#].*$/, '').replace(/^www\./, '')
  return d.length <= 253 && d.includes('.') && DOMAIN_RE.test(d) ? d : null
}

/**
 * Retire un site du journal. Retourne les jours modifiés : { jour: contenu }
 * avec null pour un jour devenu vide (clé à supprimer).
 */
export function removeDomain(days, domain) {
  const changed = {}
  for (const [day, entries] of Object.entries(days)) {
    if (!entries[domain]) continue
    const rest = { ...entries }
    delete rest[domain]
    changed[day] = Object.keys(rest).length ? rest : null
  }
  return changed
}

/**
 * Acteurs vus pour la première fois dans [from, to] : [{ name, first, domains }].
 * Vide si le journal ne remonte pas avant `from` (tout serait « nouveau »).
 */
export function newActors(days, from, to) {
  const keys = Object.keys(days).filter(d => d <= to).sort()
  if (!keys.length || keys[0] >= from) return []
  const seen = new Set()
  const fresh = new Map()
  for (const day of keys) {
    for (const [domain, e] of Object.entries(days[day])) {
      for (const a of e.a ?? []) {
        if (day < from) { seen.add(a); continue }
        if (seen.has(a)) continue
        const f = fresh.get(a) ?? { name: a, first: day, domains: [] }
        if (!f.domains.includes(domain)) f.domains.push(domain)
        fresh.set(a, f)
      }
    }
  }
  return [...fresh.values()].sort((x, y) => y.domains.length - x.domains.length || x.first.localeCompare(y.first) || x.name.localeCompare(y.name))
}

/**
 * Synthèse sur une période [from, to] (jours inclus).
 * Les parts sont calculées sur les sites distincts, pas sur les visites.
 */
export function summarize(days, from, to) {
  const sites = new Map()
  for (const day of Object.keys(days).sort()) {
    if (day < from || day > to) continue
    for (const [domain, e] of Object.entries(days[day])) {
      const site = sites.get(domain) ?? { domain, visits: 0, score: null, worst: 100, actors: new Set(), series: [], flags: {} }
      site.visits += e.n
      site.score = e.s
      site.worst = Math.min(site.worst, e.m ?? e.s)
      for (const a of e.a ?? []) site.actors.add(a)
      for (const f of FLAGS) if (e[f]) site.flags[f] = true
      if (e.c?.advertising_major) site.flags.major = true
      if (e.b) site.flags.before = true
      site.series.push({ day, score: e.s, worst: e.m ?? e.s, visits: e.n })
      sites.set(domain, site)
    }
  }
  const list = [...sites.values()]
  const count = list.length
  const share = n => (count ? n / count : 0)
  // Fiche acteur : sites où il était présent, les plus visités d'abord.
  const actorSites = new Map()
  const byVisits = [...list].sort((x, y) => y.visits - x.visits || x.domain.localeCompare(y.domain))
  for (const s of byVisits) {
    for (const a of s.actors) {
      if (!actorSites.has(a)) actorSites.set(a, [])
      actorSites.get(a).push(s.domain)
    }
  }
  const actors = [...actorSites.entries()]
    .map(([name, domains]) => ({ name, sites: domains.length, share: share(domains.length), domains }))
    .sort((x, y) => y.sites - x.sites || x.name.localeCompare(y.name))
  const refused = list.filter(s => s.flags.d)
  const byScore = [...list].sort((x, y) => x.score - y.score || x.domain.localeCompare(y.domain))
  return {
    from, to,
    sites: count,
    visits: list.reduce((n, s) => n + s.visits, 0),
    averageScore: count ? Math.round(list.reduce((n, s) => n + s.score, 0) / count) : null,
    shares: {
      major: share(list.filter(s => s.flags.major).length),
      fingerprinting: share(list.filter(s => s.flags.f).length),
      before: share(list.filter(s => s.flags.before).length),
      // Parmi les sites où vous avez refusé les cookies : null si aucun.
      refusalIgnored: refused.length ? refused.filter(s => s.flags.r).length / refused.length : null
    },
    refusedSites: refused.length,
    actors,
    // Séparés au seuil « Clean » : un site ne peut pas figurer dans les deux listes.
    worst: byScore.filter(s => s.score < CLEAN_MIN).slice(0, 5),
    best: byScore.filter(s => s.score >= CLEAN_MIN).reverse().slice(0, 5),
    siteList: list.map(s => ({ ...s, actors: [...s.actors].sort() })).sort((x, y) => x.domain.localeCompare(y.domain))
  }
}

// ─── Export / import ──────────────────────────────────────────────────────────

export function toJsonExport(days, exportedAt) {
  return { format: EXPORT_FORMAT, version: EXPORT_VERSION, exportedAt: new Date(exportedAt).toISOString(), days }
}

const CSV_COLUMNS = ['date', 'domain', 'visits', 'score', 'worst_score', ...CATEGORIES.map(c => `trackers_${c}`),
  'fingerprinting', 'third_party_cookies', 'hidden_collection', 'before_interaction', 'refused', 'refusal_ignored', 'actors']

function csvCell(v) {
  let s = String(v ?? '')
  // Neutralise les formules (tableurs) et échappe les guillemets.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(days) {
  const rows = [CSV_COLUMNS.join(',')]
  for (const day of Object.keys(days).sort()) {
    for (const domain of Object.keys(days[day]).sort()) {
      const e = days[day][domain]
      rows.push([
        day, domain, e.n, e.s, e.m ?? e.s, ...CATEGORIES.map(c => e.c?.[c] ?? 0),
        e.f ? 1 : 0, e.k ? 1 : 0, e.h ? 1 : 0, e.b ?? 0, e.d ? 1 : 0, e.r ? 1 : 0, (e.a ?? []).join(' | ')
      ].map(csvCell).join(','))
    }
  }
  return rows.join('\r\n') + '\r\n'
}

const invalid = detail => Object.assign(new Error(`Journal invalide : ${detail}`), { code: 'journal_invalid' })
const intIn = (v, min, max) => Number.isInteger(v) && v >= min && v <= max

function cleanEntry(e, where) {
  if (!e || typeof e !== 'object') throw invalid(where)
  if (!intIn(e.n, 1, 1e6) || !intIn(e.s, 0, 100)) throw invalid(where)
  const out = { n: e.n, s: e.s, m: intIn(e.m, 0, 100) ? e.m : e.s, t: Number.isFinite(e.t) ? e.t : 0, a: [], c: {} }
  if (Array.isArray(e.a)) {
    out.a = [...new Set(e.a.filter(a => typeof a === 'string' && a.length > 0 && a.length <= 200))].slice(0, MAX_ACTORS).sort()
  }
  for (const k of CATEGORIES) if (intIn(e.c?.[k], 1, 1e4)) out.c[k] = e.c[k]
  for (const f of FLAGS) if (e[f]) out[f] = 1
  if (intIn(e.b, 1, 1e4)) out.b = e.b
  return out
}

/** Valide un export JSON (fichier non fiable) et n'en garde que les champs connus. */
export function parseImport(data) {
  if (!data || data.format !== EXPORT_FORMAT) throw invalid('format')
  if (data.version !== EXPORT_VERSION) throw invalid('version')
  if (!data.days || typeof data.days !== 'object' || Array.isArray(data.days)) throw invalid('days')
  const dayKeys = Object.keys(data.days)
  if (dayKeys.length > MAX_DAYS) throw invalid('trop de jours')
  const days = {}
  for (const day of dayKeys) {
    if (!DAY_RE.test(day)) throw invalid(day)
    const entries = data.days[day]
    if (!entries || typeof entries !== 'object' || Array.isArray(entries)) throw invalid(day)
    const domains = Object.keys(entries)
    if (domains.length > MAX_DOMAINS_PER_DAY) throw invalid(`${day} : trop de sites`)
    days[day] = {}
    for (const domain of domains) {
      if (domain.length > 253 || !DOMAIN_RE.test(domain)) throw invalid(`${day} ${domain.slice(0, 40)}`)
      days[day][domain] = cleanEntry(entries[domain], `${day} ${domain}`)
    }
  }
  return days
}

/**
 * Fusionne un import dans le journal existant. Une entrée (jour, site) déjà
 * présente est gardée si elle compte au moins autant de visites : réimporter
 * le même fichier ne double rien.
 * @returns {Object<string, object>} jours modifiés seulement
 */
export function mergeImport(existing, imported) {
  const changed = {}
  for (const [day, entries] of Object.entries(imported)) {
    for (const [domain, e] of Object.entries(entries)) {
      const cur = (changed[day] ?? existing[day])?.[domain]
      if (cur && cur.n >= e.n) continue
      changed[day] = { ...(changed[day] ?? existing[day] ?? {}), [domain]: e }
    }
  }
  return changed
}
