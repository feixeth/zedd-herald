// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Archive des sources pour addons.mozilla.org : le dernier commit (git archive),
// sans les images des stores. Les modifications non commitées n'y sont pas.

import { execFileSync } from 'node:child_process'
import { readFileSync, mkdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const { version } = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8'))
const out = resolve(ROOT, `artifacts/zeddherald-${version}-source.zip`)
mkdirSync(resolve(ROOT, 'artifacts'), { recursive: true })

const dirty = execFileSync('git', ['status', '--porcelain'], { cwd: ROOT, encoding: 'utf8' }).trim()
if (dirty) console.warn('⚠ Modifications non commitées : elles ne sont pas dans l’archive des sources.')
execFileSync('git', ['archive', '--format=zip', `--prefix=zeddherald-${version}/`, '-o', out, 'HEAD', ':(exclude)store/images'], { cwd: ROOT })
console.log(`✓ ${out}`)
