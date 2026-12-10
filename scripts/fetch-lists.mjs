// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Télécharge le snapshot courant de la liste DuckDuckGo dans lists/sources/.
// Outil de développement : l'extension, elle, ne télécharge jamais rien.
// Ensuite : npm run lists:build, puis npm test (le banc montre l'effet sur les scores).

import { writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const URL_TDS = 'https://staticcdn.duckduckgo.com/trackerblocking/v6/current/extension-tds.json'
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../lists/sources/ddg-tds.json')

const res = await fetch(URL_TDS)
if (!res.ok) throw new Error(`HTTP ${res.status} sur ${URL_TDS}`)
const tds = await res.json()
if (!tds.trackers || !tds.entities || !tds.domains) throw new Error('Format inattendu : trackers/entities/domains manquants')
writeFileSync(OUT, JSON.stringify(tds) + '\n')
console.log(`✓ ${OUT} — ${Object.keys(tds.trackers).length} trackers, ${Object.keys(tds.entities).length} entités`)
console.log('  Ensuite : npm run lists:build && npm test')
