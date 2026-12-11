// Copyright 2026 Félix De Gaudenzi — ZEDD (https://zedd.fr)
// Licensed under the Apache License, Version 2.0
// https://www.apache.org/licenses/LICENSE-2.0

// Observateur de comportement, exécuté dans le monde de la page (world: MAIN)
// avant ses scripts. Il repère quatre techniques d'empreinte navigateur et le
// script qui les utilise, sans rien modifier : les fonctions d'origine sont
// appelées telles quelles, avec les mêmes arguments et le même résultat.
//   canvas : texte dessiné puis relu (toDataURL, toBlob, getImageData)
//   webgl  : lecture du fabricant ou du modèle de la carte graphique
//   audio  : rendu audio hors écran (OfflineAudioContext.startRendering)
//   fonts  : sondage de nombreuses polices (document.fonts.check)
// Chaque couple (technique, script) n'est signalé qu'une fois par page, au
// script de l'extension (src/content/interaction.js) par un événement DOM.

import {
  BEHAVIOR_EVENT, UNMASKED_VENDOR, UNMASKED_RENDERER, FONT_PROBES, scriptFromStack, isCanvasFingerprint
} from './behavior-core.js'

;(() => {
  const seen = new Set()
  const report = kind => {
    const src = scriptFromStack(new Error().stack)
    const key = `${kind} ${src}`
    if (seen.has(key) || seen.size > 50) return
    seen.add(key)
    document.dispatchEvent(new CustomEvent(BEHAVIOR_EVENT, { detail: JSON.stringify({ kind, src }) }))
  }

  // Proxy : la fonction garde son nom et sa longueur. Function.prototype.toString
  // est relayé vers la fonction d'origine, pour que rien ne trahisse l'observation.
  const originals = new WeakMap()
  const replace = (proto, name, makeHandler) => {
    const desc = proto && Object.getOwnPropertyDescriptor(proto, name)
    if (!desc || typeof desc.value !== 'function') return
    const proxy = new Proxy(desc.value, makeHandler(desc.value))
    originals.set(proxy, desc.value)
    desc.value = proxy
    Object.defineProperty(proto, name, desc)
  }
  replace(Function.prototype, 'toString', () => ({
    apply: (target, self, args) => Reflect.apply(target, originals.get(self) ?? self, args)
  }))
  const watch = (proto, name, before) => replace(proto, name, () => ({
    apply(target, self, args) {
      try { before(self, args) } catch { /* l'observation ne doit jamais casser la page */ }
      return Reflect.apply(target, self, args)
    }
  }))

  const textCanvases = new WeakSet()
  const markText = ctx => { if (ctx?.canvas) textCanvases.add(ctx.canvas) }
  const readCanvas = canvas => {
    if (canvas && isCanvasFingerprint({ hadText: textCanvases.has(canvas), width: canvas.width, height: canvas.height })) report('canvas')
  }
  const C2D = globalThis.CanvasRenderingContext2D?.prototype
  watch(C2D, 'fillText', markText)
  watch(C2D, 'strokeText', markText)
  watch(C2D, 'getImageData', ctx => readCanvas(ctx?.canvas))
  const CANVAS = globalThis.HTMLCanvasElement?.prototype
  watch(CANVAS, 'toDataURL', readCanvas)
  watch(CANVAS, 'toBlob', readCanvas)

  const gpu = (self, [param]) => { if (param === UNMASKED_VENDOR || param === UNMASKED_RENDERER) report('webgl') }
  watch(globalThis.WebGLRenderingContext?.prototype, 'getParameter', gpu)
  watch(globalThis.WebGL2RenderingContext?.prototype, 'getParameter', gpu)

  watch(globalThis.OfflineAudioContext?.prototype, 'startRendering', () => report('audio'))

  let probes = 0
  // FontFaceSet n'est pas une variable globale dans Chrome : prototype de document.fonts.
  const fontSet = globalThis.FontFaceSet?.prototype ?? (globalThis.document?.fonts && Object.getPrototypeOf(document.fonts))
  watch(fontSet, 'check', () => { if (++probes === FONT_PROBES) report('fonts') })
})()
