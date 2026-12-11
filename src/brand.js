// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Logo ZEDD : tracés du logo officiel, en deux tons. `accent` : barre du Z,
// trait du E, astérisque ; `body` : le reste. Le Z seul est le symbole de
// l'extension, le logo complet sert de signature (« par ZEDD »).

export const Z_MARK = {
  viewBox: '0 0.9 49.5 67',
  accent: ['M44.7 9.5 49.5 0.9 0 0.9 0 9.5Z'],
  body: ['M33 30.2 21.3 30.2 0 67.9 49.5 67.9 49.5 59.2 16.6 59.2Z']
}

export const ZEDD_LOGO = {
  viewBox: '0 0 233.8 68.1',
  accent: [
    'M227.7,0v5.1c0.1,0,0.3-0.1,0.8-0.3c0.5-0.2,1-0.4,1.6-0.6l2.3-0.9l1.4,3.2c-0.9,0.3-1.7,0.6-2.4,0.9c-0.6,0.2-1.2,0.4-1.7,0.6c-0.5,0.2-0.8,0.3-0.9,0.3c0,0,0.2,0.3,0.5,0.7c0.3,0.4,0.6,0.9,1,1.4c0.4,0.6,0.9,1.3,1.5,2l-2.8,2.1l-3.1-4.3c0,0-0.2,0.3-0.5,0.7c-0.3,0.5-0.6,1-1,1.5l-1.4,2.1l-3-2.1l2.9-4.1c0,0-0.3-0.1-0.8-0.3c-0.5-0.2-1.1-0.4-1.6-0.6c-0.7-0.3-1.4-0.6-2.3-0.9l1.2-3.2l2.3,0.9c0.6,0.2,1.1,0.4,1.6,0.6c0.5,0.2,0.8,0.3,0.8,0.3V0h3.4H227.7z',
    'M96.6 0.7 82.9 0.7 77.8 9.7 96.6 9.7Z',
    'M44.7 9.5 49.5 0.9 0 0.9 0 9.5Z'
  ],
  body: [
    'M186.4,2.2l-4.9,8.6c11.9,1.5,21,11.7,21,23.8c0,13.3-10.6,24-24,24h-8V30.5l-9.4,16.7v21H179c18.3,0,33.1-15.2,33.1-33.5C212.1,19.1,201.1,5.8,186.4,2.2z',
    'M131.1,1.9l-4.9,8.6c11.9,1.5,21,11.7,21,23.8c0,13.3-10.6,24-24,24h-8V30.2l-9.4,16.7v21h17.9c18.3,0,33.1-15.2,33.1-33.5C156.8,18.8,145.8,5.5,131.1,1.9z',
    'M66.3 58.9 66.3 39.2 90.4 39.2 90.4 30.3 66.3 30.3 66.3 30.2 57.1 46.6 57.1 67.8 97.1 67.8 97.1 58.9Z',
    'M33 30.2 21.3 30.2 0 67.9 49.5 67.9 49.5 59.2 16.6 59.2Z'
  ]
}

/** Logo en SVG autonome (pages statiques, icônes, captures). */
export function brandSvg(logo, { accent, body, height, title }) {
  const [, , w, h] = logo.viewBox.split(' ').map(Number)
  const width = height ? Math.round((height * w / h) * 100) / 100 : undefined
  const size = height ? ` width="${width}" height="${height}"` : ''
  const label = title ? ` role="img" aria-label="${title}"` : ' aria-hidden="true"'
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${logo.viewBox}"${size}${label}>` +
    logo.accent.map(d => `<path fill="${accent}" d="${d}"/>`).join('') +
    logo.body.map(d => `<path fill="${body}" d="${d}"/>`).join('') + '</svg>'
}
