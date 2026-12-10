// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Outil de développement : enregistre, par onglet, les requêtes et la présence
// d'un Set-Cookie, depuis le même point de vue que ZeddHerald (webRequest).
// Les valeurs des cookies ne sont jamais lues.
const log = new Map() // requestId → entrée

chrome.webRequest.onBeforeRequest.addListener(d => {
  if (d.tabId < 0) return
  log.set(d.requestId, { tabId: d.tabId, url: d.url, type: d.type, t: Math.round(d.timeStamp) })
}, { urls: ['<all_urls>'] })

chrome.webRequest.onHeadersReceived.addListener(d => {
  const e = log.get(d.requestId)
  if (e && d.responseHeaders?.some(h => h.name.toLowerCase() === 'set-cookie')) e.setCookie = true
}, { urls: ['<all_urls>'] }, ['responseHeaders', 'extraHeaders'])

// Lu par scripts/capture/capture-sites.mjs via l'évaluation dans le worker.
globalThis.dump = tabId => [...log.values()].filter(e => e.tabId === tabId).sort((a, b) => a.t - b.t)
globalThis.reset = () => log.clear()
