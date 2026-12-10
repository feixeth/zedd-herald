// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Ajoute au banc de régression un site capturé à la main (HAR exporté depuis un
// vrai navigateur), utile pour les sites qui bloquent les navigateurs automatisés.
//
//   npm run capture:har -- chemin/vers/fichier.har kiabi.com
//
// Exporter le HAR « avec données sensibles » pour garder les Set-Cookie ; seules
// les URL et la présence d'un Set-Cookie sont conservées dans la fixture.

import { readFileSync, writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { harToCapture } from '../../src/core/replay.js'

const [harPath, id] = process.argv.slice(2)
if (!harPath || !id) {
  console.error('Usage : npm run capture:har -- <fichier.har> <identifiant, ex. kiabi.com>')
  process.exit(1)
}

const MAX_URL = 400
const capture = harToCapture(JSON.parse(readFileSync(harPath, 'utf8')))
const fixture = {
  id,
  url: capture.finalUrl,
  finalUrl: capture.finalUrl,
  status: 200,
  title: capture.title,
  capturedAt: new Date().toISOString().slice(0, 10),
  browser: 'HAR importé',
  protocol: capture.cookiesKnown
    ? 'HAR exporté manuellement depuis un navigateur'
    : 'HAR exporté manuellement, sans Set-Cookie (export assaini) : critère cookies non évalué',
  requests: capture.requests.map(r => ({ ...r, url: r.url.slice(0, MAX_URL) }))
}
const out = resolve(dirname(fileURLToPath(import.meta.url)), `../../tests/fixtures/sites/${id}.json`)
writeFileSync(out, JSON.stringify(fixture, null, 1) + '\n')
console.log(`✓ ${out} — ${fixture.requests.length} requêtes${capture.cookiesKnown ? '' : ' (sans cookies)'}`)
console.log('  Ensuite : npx vitest -u tests/bench.test.js, puis relire le diff de l’instantané.')
