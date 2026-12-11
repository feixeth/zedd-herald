// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Reconnaît un clic « Refuser » ou « Accepter » dans un bandeau de cookies.
// Logique pure : reçoit le chemin du clic (event.composedPath(), shadow DOM
// ouvert compris) et ne lit que les éléments de ce chemin : identifiants,
// classes et texte court du bouton cliqué. Aucune saisie, aucun cookie.

// Boutons des outils de consentement courants : [sélecteur, choix, outil].
const KNOWN = [
  ['#didomi-notice-disagree-button', 'refuse', 'Didomi'],
  ['.didomi-continue-without-agreeing', 'refuse', 'Didomi'],
  ['#didomi-notice-agree-button', 'accept', 'Didomi'],
  ['#onetrust-reject-all-handler', 'refuse', 'OneTrust'],
  ['.ot-pc-refuse-all-handler', 'refuse', 'OneTrust'],
  ['#onetrust-accept-btn-handler', 'accept', 'OneTrust'],
  ['#accept-recommended-btn-handler', 'accept', 'OneTrust'],
  ['#axeptio_btn_dismiss', 'refuse', 'Axeptio'],
  ['#axeptio_btn_acceptAll', 'accept', 'Axeptio'],
  ['#tarteaucitronAllDenied', 'refuse', 'tarteaucitron'],
  ['#tarteaucitronAllDenied2', 'refuse', 'tarteaucitron'],
  ['#tarteaucitronAllAllowed', 'accept', 'tarteaucitron'],
  ['#tarteaucitronPersonalize2', 'accept', 'tarteaucitron'],
  ['#CybotCookiebotDialogBodyButtonDecline', 'refuse', 'Cookiebot'],
  ['#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll', 'accept', 'Cookiebot'],
  ['#CybotCookiebotDialogBodyButtonAccept', 'accept', 'Cookiebot'],
  ['[data-testid="uc-deny-all-button"]', 'refuse', 'Usercentrics'],
  ['[data-testid="uc-accept-all-button"]', 'accept', 'Usercentrics'],
  ['.cky-btn-reject', 'refuse', 'CookieYes'],
  ['.cky-btn-accept', 'accept', 'CookieYes'],
  ['.sp_choice_type_13', 'refuse', 'Sourcepoint'],
  ['.sp_choice_type_11', 'accept', 'Sourcepoint'],
  ['.fc-cta-do-not-consent', 'refuse', 'Google'],
  ['.fc-cta-consent', 'accept', 'Google'],
  ['#truste-consent-required', 'refuse', 'TrustArc'],
  ['#truste-consent-button', 'accept', 'TrustArc'],
  ['.cmplz-deny', 'refuse', 'Complianz'],
  ['.cmplz-accept', 'accept', 'Complianz'],
  ['#cookiescript_reject', 'refuse', 'Cookie-Script'],
  ['#cookiescript_accept', 'accept', 'Cookie-Script'],
  ['.iubenda-cs-reject-btn', 'refuse', 'iubenda'],
  ['.iubenda-cs-accept-btn', 'accept', 'iubenda'],
  ['.cmpboxbtnno', 'refuse', 'consentmanager'],
  ['.cmpboxbtnyes', 'accept', 'consentmanager']
]

// Texte du bouton (minuscules, sans accents, espaces réduits), ancré au début.
// Les refus passent en premier : « accepter uniquement les nécessaires » est un refus.
const REFUSE = [
  /^(tout )?refuser( tout)?( les cookies| les traceurs)?$/,
  /^je refuse/,
  /^refuser et (fermer|continuer)/,
  /^continuer sans accepter/,
  /^(accepter )?(uniquement|seulement) les (cookies |traceurs )?(strictement )?(necessaires|essentiels)/,
  /^(reject|decline|deny|refuse)( all)?( cookies)?$/,
  /^(reject|decline) (and close|optional cookies)/,
  /^(only|use) (strictly )?(necessary|essential)( cookies)?( only)?$/,
  /^(strictly )?(necessary|essential) (cookies )?only$/,
  /^continue without (accepting|agreeing)/,
  /^(alle )?ablehnen$/,
  /^rechazar( todo| todas)?$/,
  /^rifiuta( tutto| tutti)?$/
]
const ACCEPT = [
  /^(tout )?accepter( tout)?( les cookies| les traceurs)?$/,
  /^j.?accepte/,
  /^accepter et (fermer|continuer|poursuivre)/,
  /^(accept|allow|agree)( all)?( cookies)?$/,
  /^(accept|agree) and (close|continue)/,
  /^i (accept|agree)/,
  /^(d.?accord|ok)$/,
  /^(alle )?akzeptieren$/,
  /^aceptar( todo| todas)?$/,
  /^accetta( tutto| tutti)?$/
]

// Conteneur qui ressemble à un bandeau de consentement (id, classe ou libellé).
const BANNER = /cookie|consent|gdpr|rgpd|\bcmp|privacy|didomi|onetrust|axeptio|tarteaucitron|cybot|usercentrics|sp_message|qc-cmp|truste|cmplz|iubenda|cky-|fc-consent/i

const CLICKABLE = 'button, a, [role="button"], input[type="button"], input[type="submit"]'
const MAX_DEPTH = 25
const MAX_TEXT = 60

const isElement = n => n?.nodeType === 1 && typeof n.matches === 'function'

function safeMatches(el, selector) {
  try { return el.matches(selector) } catch { return false }
}

export function normalize(text) {
  return String(text ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[’`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

/** Choix exprimé par un libellé de bouton : 'refuse', 'accept' ou null. */
export function decisionFromText(text) {
  const s = normalize(text)
  if (!s || s.length > MAX_TEXT) return null
  if (REFUSE.some(re => re.test(s))) return 'refuse'
  if (ACCEPT.some(re => re.test(s))) return 'accept'
  return null
}

function label(el) {
  return el.innerText || el.textContent || el.value || el.getAttribute?.('aria-label') || ''
}

/**
 * @param {object[]} path chemin du clic, de la cible vers la racine
 * @returns {{decision: 'refuse'|'accept', cmp: string|null}|null}
 */
export function detectConsentClick(path) {
  const elements = (path ?? []).filter(isElement).slice(0, MAX_DEPTH)
  for (const el of elements.slice(0, 6)) {
    for (const [selector, decision, cmp] of KNOWN) {
      if (safeMatches(el, selector)) return { decision, cmp }
    }
  }
  const button = elements.find(el => safeMatches(el, CLICKABLE))
  if (!button) return null
  const decision = decisionFromText(label(button))
  if (!decision) return null
  const inBanner = elements.some(el => BANNER.test(`${el.id ?? ''} ${el.getAttribute?.('class') ?? ''} ${el.getAttribute?.('aria-label') ?? ''}`))
  return inBanner ? { decision, cmp: null } : null
}
