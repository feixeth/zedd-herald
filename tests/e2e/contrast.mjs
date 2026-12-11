// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Contraste WCAG de chaque texte visible d'une page, contre son fond effectif
// (fonds semi-transparents et opacité des ancêtres compris). Exécutée dans la
// page par puppeteer : la fonction doit rester autonome (aucune variable externe).
// Renvoie la liste des textes sous le seuil (4,5:1, ou 3:1 pour un grand texte).
export function contrastAudit() {
  const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).filter(Boolean).map(Number); return { r, g, b, a } }
  const lum = ({ r, g, b }) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
  const blend = (top, bottom) => ({ r: top.r * top.a + bottom.r * (1 - top.a), g: top.g * top.a + bottom.g * (1 - top.a), b: top.b * top.a + bottom.b * (1 - top.a), a: 1 })
  const bgOf = el => {
    const layers = []
    for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break } }
    let base = { r: 255, g: 255, b: 255, a: 1 }
    for (const l of layers.reverse()) base = blend(l, base)
    return base
  }
  const out = []
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const seen = new Set()
  while (walker.nextNode()) {
    const n = walker.currentNode
    const el = n.parentElement
    if (!el || seen.has(el) || !n.textContent.trim()) continue
    seen.add(el)
    const cs = getComputedStyle(el)
    const rect = el.getBoundingClientRect()
    if (cs.visibility === 'hidden' || cs.display === 'none' || rect.width === 0 || el.closest('.sr-only,[aria-hidden="true"],:disabled')) continue
    const fg = parse(cs.color); if (!fg) continue
    // Opacité des ancêtres : elle éclaircit le texte comme une couleur transparente.
    for (let e = el; e; e = e.parentElement) fg.a *= Number(getComputedStyle(e).opacity)
    const bg = bgOf(el)
    const L1 = lum(blend(fg, bg)), L2 = lum(bg)
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)
    const size = parseFloat(cs.fontSize), bold = Number(cs.fontWeight) >= 700
    const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5
    if (ratio < need) out.push(`${ratio.toFixed(2)} < ${need} « ${n.textContent.trim().slice(0, 40)} » ${cs.color} / ${el.className || el.tagName}`)
  }
  return out
}
