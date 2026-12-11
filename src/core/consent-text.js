// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Phrase décrivant votre choix de consentement et son effet. Partagée par
// l'interface et l'export Markdown ; les textes viennent de `i18n`.

import { consentSummary } from './explain.js'

/**
 * @param {object} state état d'analyse
 * @param {{t: Function, tn: Function, formatTime: Function}} i18n
 * @param {{live?: boolean}} [opts] live : page suivie en direct (l'astuce n'a pas de sens sur un fichier HAR)
 * @returns {{tone: 'bad'|'warn'|'ok'|'neutral'|'tip', title: string, body: string[]}|null}
 */
export function describeConsent(state, { t, tn, formatTime }, { live = true } = {}) {
  const c = consentSummary(state)
  if (!c) {
    if (!live || !state.requests.cmps.length) return null
    return { tone: 'tip', title: t('consent_tip_title'), body: [t('consent_tip_body')] }
  }
  const time = formatTime(c.at)
  const extra = []
  if (c.source === 'remembered') extra.push(t('consent_remembered'))
  if (c.cmp) extra.push(t('consent_via', c.cmp))

  if (c.decision === 'accept') {
    return { tone: 'neutral', title: t('consent_accepted_title'), body: [t('consent_accepted_body', time), ...extra] }
  }
  if (c.ignored) {
    return { tone: 'bad', title: t('consent_ignored_title'), body: [tn('consent_ignored_body', c.ignored, time), ...extra] }
  }
  const partial = c.contacted - c.ignored
  if (partial || c.cookies) {
    const body = []
    if (partial) body.push(tn('consent_partial_body', partial, time))
    if (c.cookies) body.push(tn('consent_cookies_body', c.cookies, time))
    return { tone: 'warn', title: t('consent_partial_title'), body: [...body, ...extra] }
  }
  return { tone: 'ok', title: t('consent_respected_title'), body: [t('consent_respected_body', time), ...extra] }
}
