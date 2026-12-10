// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

import js from '@eslint/js'
import vue from 'eslint-plugin-vue'
import globals from 'globals'

export default [
  { ignores: ['dist/', 'artifacts/', 'node_modules/'] },
  js.configs.recommended,
  ...vue.configs['flat/essential'],
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.webextensions }
    }
  },
  {
    files: ['vite.config.js', 'eslint.config.js', 'tests/**', 'scripts/**/*.mjs'],
    languageOptions: { globals: { ...globals.node } }
  }
]
