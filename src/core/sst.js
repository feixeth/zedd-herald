// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Détection d'indices de server-side tagging (SST) / collecte first-party.
// Le SST se voit surtout sur des sous-domaines du site visité
// (ex. sgtm.monsite.fr) : c'est là qu'il faut regarder en priorité.

// Premier label d'un sous-domaine first-party → solution probable.
const FIRST_PARTY_LABELS = {
  sgtm: 'GTM Server-Side',
  ssgtm: 'GTM Server-Side',
  'server-gtm': 'GTM Server-Side',
  'gtm-server': 'GTM Server-Side',
  sst: 'Server-side tagging',
  tagging: 'Server-side tagging',
  cdtm: 'Commanders Act',
  tagcommander: 'Commanders Act',
  smetrics: 'Adobe (collecte first-party)'
}

// Chemins typiques d'un conteneur GTM servi depuis le domaine du site.
const FIRST_PARTY_PATHS = [
  { re: /^\/gtm\.js$/, label: 'GTM Server-Side' },
  { re: /^\/gtag\/js$/, label: 'GTM Server-Side' },
  { re: /^\/g\/collect$/, label: 'GTM Server-Side' }
]

// Points de collecte server-side identifiables même en tiers.
const THIRD_PARTY_HOST_SUFFIXES = {
  'collect.tealiumiq.com': 'Tealium EventStream',
  'stape.io': 'Stape (GTM Server-Side)',
  'stape.net': 'Stape (GTM Server-Side)'
}

/**
 * @param {object} p
 * @param {string} p.url        URL complète de la requête
 * @param {string} p.hostname   hostname de la requête
 * @param {string} p.requestRoot domaine racine de la requête
 * @param {string} p.pageDomain domaine racine de la page visitée
 * @returns {string|null} libellé de la solution détectée
 */
export function detectSst({ url, hostname, requestRoot, pageDomain }) {
  if (!hostname) return null

  if (requestRoot === pageDomain) {
    const isSubdomain = hostname !== pageDomain && hostname !== `www.${pageDomain}`
    if (isSubdomain) {
      const label = hostname.slice(0, -(pageDomain.length + 1)).split('.')[0]
      if (FIRST_PARTY_LABELS[label]) return FIRST_PARTY_LABELS[label]
    }
    let path = ''
    try { path = new URL(url).pathname } catch { /* URL invalide */ }
    // Sur le domaine du site (sous-domaine ou non), un /gtm.js n'a rien à faire
    // ailleurs que chez Google… sauf s'il est servi par un conteneur server-side.
    for (const { re, label } of FIRST_PARTY_PATHS) {
      if (re.test(path)) return label
    }
    return null
  }

  for (const [suffix, label] of Object.entries(THIRD_PARTY_HOST_SUFFIXES)) {
    if (hostname === suffix || hostname.endsWith(`.${suffix}`)) return label
  }
  return null
}
