// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

import { createApp } from 'vue'
import WelcomeApp from './WelcomeApp.vue'
import { lang } from '../i18n.js'
import '../theme.css'
import { initTheme } from '../theme.js'

document.documentElement.lang = lang
initTheme()

createApp(WelcomeApp).mount('#app')
