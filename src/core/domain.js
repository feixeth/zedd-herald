// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Découpage volontairement simple en v1.2 (inchangé depuis v1.1).
// v1.3 : remplacement par la Public Suffix List.
const TWO_PART_TLDS = ['co.uk', 'com.au', 'com.br', 'co.jp', 'org.uk', 'net.au']

export function getRootDomain(hostname) {
  if (!hostname) return null
  const parts = hostname.replace(/^www\./, '').split('.')
  if (parts.length <= 2) return parts.join('.')
  if (TWO_PART_TLDS.includes(parts.slice(-2).join('.'))) return parts.slice(-3).join('.')
  return parts.slice(-2).join('.')
}

export function extractHostname(url) {
  try { return new URL(url).hostname.toLowerCase() } catch { return null }
}

export function isAnalyzableUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url)
}
