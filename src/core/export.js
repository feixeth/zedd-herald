// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Export du rapport d'une page en Markdown (copier-coller dans un ticket, un
// mail, une note). Les textes viennent de `i18n` : la fonction reste pure.

import { explainScore } from './explain.js'
import { describeConsent } from './consent-text.js'
import { pageActors, byCountry } from './where.js'

const esc = s => String(s).replace(/[|\\`*_[\]<>]/g, m => `\\${m}`)

function domainCell(entry, i18n) {
  const notes = []
  if (entry.owner) notes.push(entry.owner)
  if (entry.sameOwner) notes.push(i18n.t('item_same_owner'))
  if (entry.via === 'cname') notes.push(i18n.t('item_via_cname'))
  if (entry.cookieAfterRefusal) notes.push(i18n.t('item_cookie_after_refusal'))
  if (entry.observed) notes.push(i18n.t('item_observed', entry.observed.map(k => i18n.t(`behavior_${k}`)).join(', ')))
  if (entry.firstParty) notes.push(i18n.t('item_first_party'))
  if (entry.securityProbable) notes.push(i18n.t('item_security_probable'))
  if (entry.unattributed) notes.push(i18n.t('item_unattributed'))
  if (entry.afterRefusal) notes.push(i18n.t('item_after_refusal'))
  else if (entry.beforeInteraction === true) notes.push(i18n.t('item_before'))
  if (entry.points === 0) notes.push(i18n.t(entry.capped ? 'item_capped' : entry.uncounted ? 'item_uncounted' : 'item_included'))
  const pts = entry.points > 0 ? ` −${entry.points}` : ''
  return `${esc(entry.domain)}${pts}${notes.length ? ` (${esc(notes.join(', '))})` : ''}`
}

/**
 * @param {object} state  état d'analyse
 * @param {{t: Function, tn: Function, pick: Function, formatDate: Function, formatTime: Function}} i18n
 * @param {{version: string, at: number, url?: string}} meta
 */
export function toMarkdown(state, i18n, { version, at, url }) {
  const { t, pick, formatDate } = i18n
  const out = []
  out.push(`# ${t('md_title', state.domain)}`, '')
  if (url) out.push(`<${url}>`, '')
  out.push(`**${t('md_score', state.score, state.label)}**`, '')
  out.push(`_${t('md_meta', version, formatDate(at), state.listVersion ?? '—')}_`, '')

  if (i18n.countryName) {
    const seats = byCountry(pageActors(state))
    if (seats.length) out.push(`${t('seats_label')} ${seats.map(s => `${i18n.countryName(s.country)} ${s.count}`).join(' · ')}`, '')
  }

  const consent = describeConsent(state, i18n, { live: false })
  if (consent) out.push(`## ${t('md_consent')}`, '', `**${consent.title}** — ${consent.body.join(' ')}`, '')

  const lines = explainScore(state).filter(l => l.points > 0)
  if (lines.length) {
    out.push(`## ${t('section_score')}`, '')
    out.push(`| ${t('md_col_criterion')} | ${t('md_col_points')} | ${t('md_col_domains')} |`, '|---|---:|---|')
    for (const l of lines) {
      const domains = l.key === 'reputation' ? esc(pick(l.reason))
        : l.items.length ? l.items.map(e => domainCell(e, i18n)).join('<br>')
          : '—'
      out.push(`| ${t(`line_${l.key}`)} | −${l.points} | ${domains} |`)
    }
    out.push('')
  }

  const warnings = []
  if (state.sstWarning) warnings.push(t('sst_tooltip', state.sstWarning))
  if (state.cname) warnings.push(t('cname_tooltip', state.cname))
  if (warnings.length) {
    out.push(`## ${t('md_warnings')}`, '', ...warnings.map(w => `- ${w}`), '')
  }

  const r = state.requests
  const neutral = [
    [t('list_cmps'), r.cmps], [t('list_cdns'), r.cdns], [t('list_unknown'), r.unknown]
  ].filter(([, items]) => items.length)
  if (neutral.length) {
    out.push(`## ${t('md_neutral')}`, '')
    for (const [title, items] of neutral) {
      out.push(`- **${title}** (${items.length}) — ${items.map(i => esc(i.domain ?? i)).join(', ')}`)
    }
    out.push('')
  }

  out.push('---', '', `_${t('md_footer')}_`, '')
  return out.join('\n')
}
