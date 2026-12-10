// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

import { getDomain } from 'tldts'

// Domaine « enregistrable » selon la Public Suffix List, sections ICANN et
// privée : boutique.myshopify.com, x.github.io ou d123.cloudfront.net sont
// chacun un site à part entière, pas un sous-domaine de leur hébergeur.
// Pour une IP ou un nom sans suffixe connu (localhost), le hostname lui-même.
export function getRootDomain(hostname) {
  if (!hostname) return null
  const host = hostname.toLowerCase().replace(/\.$/, '')
  return getDomain(host, { allowPrivateDomains: true }) ?? host
}

export function extractHostname(url) {
  try { return new URL(url).hostname.toLowerCase() } catch { return null }
}

export function isAnalyzableUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url)
}

/** www.a.b.exemple.fr → ['www.a.b.exemple.fr', 'a.b.exemple.fr', 'b.exemple.fr', 'exemple.fr', 'fr'] */
export function hostnameSuffixes(hostname) {
  const parts = hostname.split('.')
  return parts.map((_, i) => parts.slice(i).join('.'))
}
