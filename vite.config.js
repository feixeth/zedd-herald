// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve, dirname } from 'path'
import { readFileSync, writeFileSync, cpSync, mkdirSync, existsSync, renameSync, rmSync } from 'fs'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const TARGETS = ['chrome', 'firefox']
const PAGES = ['popup', 'report', 'journal', 'welcome']

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

// Assemble l'extension : manifest (version = package.json), pages, icônes, traductions.
function extensionAssets(mode) {
  return {
    name: 'zeddherald-extension-assets',
    closeBundle() {
      const outDir = resolve(__dirname, `dist/${mode}`)
      const pkg = readJson(resolve(__dirname, 'package.json'))

      const manifest = readJson(resolve(__dirname, `manifest.${mode}.json`))
      const ordered = { manifest_version: manifest.manifest_version, name: manifest.name, version: pkg.version, ...manifest }
      writeFileSync(resolve(outDir, 'manifest.json'), JSON.stringify(ordered, null, 2) + '\n')

      for (const page of PAGES) {
        const htmlSrc = resolve(outDir, `src/${page}/index.html`)
        if (existsSync(htmlSrc)) {
          mkdirSync(resolve(outDir, page), { recursive: true })
          renameSync(htmlSrc, resolve(outDir, `${page}/index.html`))
        }
      }
      rmSync(resolve(outDir, 'src'), { recursive: true, force: true })

      // Scripts de page : scripts classiques, pas des modules. On les isole dans
      // une fonction pour qu'aucune constante ne fuie dans la portée globale.
      for (const name of ['interaction', 'behavior']) {
        const content = resolve(outDir, `content/${name}.js`)
        const code = readFileSync(content, 'utf8')
        if (/^\s*(import|export)\b/m.test(code)) throw new Error(`content/${name}.js ne doit ni importer ni exporter`)
        writeFileSync(content, `(() => {\n${code}\n})()\n`)
      }

      cpSync(resolve(__dirname, 'icons'), resolve(outDir, 'icons'), { recursive: true })
      cpSync(resolve(__dirname, '_locales'), resolve(outDir, '_locales'), { recursive: true })
      // Méthodologie et politique de confidentialité, consultables hors ligne depuis l'accueil.
      cpSync(resolve(__dirname, 'docs'), resolve(outDir, 'docs'), { recursive: true })
      console.log(`✓ dist/${mode} (v${pkg.version})`)
    }
  }
}

export default defineConfig(({ mode }) => {
  // `vitest` charge aussi cette config (mode "test") : pas de contrôle de cible.
  if (mode !== 'test' && !TARGETS.includes(mode)) {
    throw new Error(`Cible inconnue "${mode}". Utiliser --mode chrome ou --mode firefox.`)
  }

  return {
    plugins: [vue(), mode !== 'test' && extensionAssets(mode)].filter(Boolean),

    build: {
      outDir: `dist/${mode}`,
      emptyOutDir: true,
      target: 'es2022',
      rollupOptions: {
        input: {
          'background/service-worker': resolve(__dirname, 'src/background/service-worker.js'),
          'content/interaction': resolve(__dirname, 'src/content/interaction.js'),
          'content/behavior': resolve(__dirname, 'src/content/behavior.js'),
          'popup/index': resolve(__dirname, 'src/popup/index.html'),
          'report/index': resolve(__dirname, 'src/report/index.html'),
          'journal/index': resolve(__dirname, 'src/journal/index.html'),
          'welcome/index': resolve(__dirname, 'src/welcome/index.html')
        },
        output: {
          entryFileNames: '[name].js',
          chunkFileNames: 'chunks/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash][extname]'
        }
      }
    },

    test: {
      include: ['tests/**/*.test.js'],
      environment: 'node'
    }
  }
})
