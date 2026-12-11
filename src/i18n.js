// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Traductions : _locales/<langue>/messages.json (les deux fichiers ont les mêmes clés : tests/i18n.test.js).
// Le navigateur choisit la langue ; à défaut, l'anglais (default_locale).

import browser from 'webextension-polyfill'

export function t(key, ...subs) {
  return browser.i18n.getMessage(key, subs.map(String)) || key
}

/** Langue effectivement servie par les fichiers de messages ('fr' ou 'en'). */
export const lang = t('lang') === 'fr' ? 'fr' : 'en'

const plural = new Intl.PluralRules(lang)

/** Variante _one / _other selon n (règles de la langue), n en $1. */
export function tn(key, n, ...subs) {
  return t(`${key}_${plural.select(n) === 'one' ? 'one' : 'other'}`, n, ...subs)
}

/** Texte bilingue venant des données ({ fr, en }) ou chaîne simple. */
export function pick(text) {
  if (!text || typeof text === 'string') return text ?? ''
  return text[lang] ?? text.fr ?? text.en ?? ''
}

export function formatDate(ms) {
  return new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeStyle: 'short' }).format(ms)
}

/** Jour AAAA-MM-JJ (local) en date courte lisible. */
export function formatDay(day) {
  const [y, m, d] = day.split('-').map(Number)
  return new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(new Date(y, m - 1, d))
}

export function formatPercent(x) {
  return new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 0 }).format(x)
}

export function formatTime(ms) {
  return new Intl.DateTimeFormat(lang, { timeStyle: 'short' }).format(ms)
}

const regions = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames([lang], { type: 'region' }) : null

/** Nom du pays dans la langue de l'interface (code ISO 3166-1). */
export function countryName(code) {
  if (!code) return t('country_unknown')
  try { return regions?.of(code) ?? code } catch { return code }
}
