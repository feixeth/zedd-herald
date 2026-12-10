// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

import { getRootDomain } from './domain.js'

// Ordre de priorité inchangé depuis v1.1 (recalibrage prévu en v1.3).
export function classifyDomain(domain, list) {
  const root = getRootDomain(domain)
  for (const c of [domain, root]) {
    if (!c) continue
    if (list.fingerprinters?.[c]) return { type: 'fingerprinter' }
    if (list.tag_managers?.[c])   return { type: 'tag_manager' }
    if (list.cmps?.[c])           return { type: 'cmp' }
    if (list.cdns?.[c])           return { type: 'cdn' }
    if (list.trackers?.[c])       return { type: 'tracker', category: list.trackers[c] }
  }
  return { type: 'unknown' }
}
