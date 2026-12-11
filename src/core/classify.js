// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

import { hostnameSuffixes } from './domain.js'

// Format de la liste (voir scripts/build-lists.mjs) :
//   domains[d] = { k, c?, kTrack?, r?: [[regex, 'b'|'i'|'fp']], o?: index d'entité }
//   k = tracker | fingerprinter | tag_manager | cmp | cdn (neutre)
//   Une entrée neutre (k = cdn) devient du tracking (kTrack, c) quand une règle 'b' correspond.
//   Une entrée de tracking redevient neutre quand une règle 'i' correspond.

const ruleCache = new WeakMap()

function compiledRules(list, domain, entry) {
  let perList = ruleCache.get(list)
  if (!perList) { perList = new Map(); ruleCache.set(list, perList) }
  let rules = perList.get(domain)
  if (!rules) {
    rules = (entry.r ?? []).flatMap(([pattern, action]) => {
      try { return [{ re: new RegExp(pattern), action }] } catch { return [] }
    })
    perList.set(domain, rules)
  }
  return rules
}

/** Entrée la plus spécifique : hostname complet, puis domaines parents. */
export function findEntry(hostname, list) {
  for (const candidate of hostnameSuffixes(hostname)) {
    const entry = list.domains?.[candidate]
    if (entry) return { domain: candidate, entry }
  }
  return null
}

export function ownerName(index, list) {
  return index === undefined ? null : (list.entities?.[index] ?? null)
}

/** Propriétaire connu d'un domaine (site visité ou domaine tiers). */
export function ownerOf(domain, list) {
  for (const candidate of hostnameSuffixes(domain)) {
    const i = list.entityOf?.[candidate] ?? list.domains?.[candidate]?.o
    if (i !== undefined) return ownerName(i, list)
  }
  return null
}

/**
 * Classe une requête.
 * @returns {{type: 'tracker'|'fingerprinter'|'tag_manager'|'cmp'|'cdn'|'unknown', category?: string, owner?: string|null}}
 */
export function classifyRequest(hostname, url, list) {
  const found = findEntry(hostname, list)
  if (!found) return { type: 'unknown' }
  const { domain, entry } = found
  const owner = ownerName(entry.o, list)

  let type = entry.k
  // Les règles des listes ne contiennent jamais de port : « site.net:8443/x » doit valoir « site.net/x ».
  const target = url.replace(/^([a-z][a-z0-9+.-]*:\/\/[^/?#:]+):\d+/i, '$1')
  for (const { re, action } of compiledRules(list, domain, entry)) {
    if (!re.test(target)) continue
    if (action === 'i') type = 'cdn'
    else if (action === 'fp') type = 'fingerprinter'
    else type = entry.k === 'cdn' ? (entry.kTrack ?? 'tracker') : entry.k
    break
  }

  if (type === 'tracker') return { type, category: entry.c ?? 'other', owner }
  return { type, owner }
}

/** Sous-domaine du site qui pointe (CNAME) vers un tracker connu : cible ou null. */
export function cnameTarget(hostname, list) {
  // dynamicCnames : résolutions DNS faites pendant la navigation (Firefox).
  return list.cnames?.[hostname] ?? list.dynamicCnames?.get?.(hostname) ?? null
}
