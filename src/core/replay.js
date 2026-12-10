// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Rejouer une capture (banc de régression, fichier HAR) dans l'analyseur,
// exactement comme si les requêtes avaient été vues en direct.

import { createPageState, recordRequest, recordResponseHeaders } from './analyzer.js'

const SET_COOKIE = [{ name: 'set-cookie' }]

/**
 * @param {{finalUrl: string, requests: {url: string, type?: string, setCookie?: boolean}[]}} capture
 * @returns état d'analyse, ou null si l'URL de la page n'est pas analysable
 */
export function analyzeCapture(capture, list) {
  const state = createPageState(capture.finalUrl, list)
  if (!state) return null
  for (const r of capture.requests) {
    // Le document principal précède l'analyse (elle démarre à son affichage).
    if (r.type === 'main_frame' || r.type === 'document') continue
    recordRequest(state, r.url, list)
    if (r.setCookie) recordResponseHeaders(state, r.url, SET_COOKIE)
  }
  return state
}

/**
 * Convertit un fichier HAR (export DevTools Chrome ou Firefox) en capture.
 * @param {object} har contenu JSON du fichier
 * @returns {{finalUrl: string, title: string, requests: object[], cookiesKnown: boolean, pageCount: number}}
 */
export function harToCapture(har) {
  const entries = har?.log?.entries
  if (!Array.isArray(entries) || entries.length === 0) {
    throw Object.assign(new Error('Fichier HAR invalide ou vide.'), { code: 'har_invalid' })
  }
  const pages = har.log.pages ?? []
  const firstPageId = pages[0]?.id
  const ofPage = firstPageId ? entries.filter(e => !e.pageref || e.pageref === firstPageId) : entries

  const isDocument = e => (e._resourceType ?? '').toLowerCase() === 'document' ||
    /text\/html/i.test(e.response?.content?.mimeType ?? '')
  const doc = ofPage.find(isDocument) ?? ofPage[0]

  let cookiesKnown = false
  const requests = ofPage.map(e => {
    const headers = e.response?.headers ?? []
    const setCookie = headers.some(h => h.name?.toLowerCase() === 'set-cookie') || (e.response?.cookies?.length ?? 0) > 0
    if (setCookie) cookiesKnown = true
    return {
      url: e.request?.url,
      type: e === doc ? 'main_frame' : (e._resourceType ?? 'other'),
      ...(setCookie && { setCookie: true })
    }
  }).filter(r => typeof r.url === 'string' && /^https?:/i.test(r.url))

  return {
    finalUrl: doc.request?.url,
    title: pages[0]?.title ?? '',
    requests,
    // Les exports « assainis » (Chrome par défaut) retirent les Set-Cookie :
    // l'absence totale de cookies veut alors dire « inconnu », pas « aucun ».
    cookiesKnown,
    pageCount: pages.length
  }
}
