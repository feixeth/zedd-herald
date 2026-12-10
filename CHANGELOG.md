# Changelog

Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/). Versions selon [SemVer](https://semver.org/lang/fr/).

## [1.2.0] — 2026-12

Version « fiable » : aucune nouvelle fonction de fond, mais l'extension fait enfin ce qu'elle annonce.

### Corrigé
- **Cookies tiers invisibles sous Chrome.** Depuis Chrome 72, l'en-tête `Set-Cookie` n'est transmis qu'avec l'option `extraHeaders`, absente jusqu'ici : le critère « cookies tiers » ne se déclenchait jamais sous Chrome. Conséquence : les scores Chrome peuvent baisser de 8 points par rapport à la v1.1.
- **Analyse perdue quand le navigateur met l'extension en veille** (service worker MV3 arrêté après ~30 s d'inactivité). L'état de chaque onglet est désormais conservé dans `storage.session` (mémoire, jamais sur disque) et restauré au réveil. Les événements sont traités dans l'ordre via une file unique.
- **Détection SPA inopérante.** Le content script remplaçait `history.pushState` dans son monde isolé, sans effet sur la page. Il est supprimé.
- **Server-side tagging first-party jamais détecté.** Le test intervenait après l'exclusion des requêtes first-party. Il porte maintenant sur les sous-domaines du site (`sgtm.`, `cdtm.`, `smetrics.`…) et sur les conteneurs GTM servis depuis le domaine du site (`/gtm.js`, `/g/collect`). Les motifs trop larges de la v1.1 (`gtm.`, `segment.`, `tc_privacy`…) sont retirés.

### Modifié
- **Navigation interne (SPA)** : elle ne remet plus le score à 100. Seul le chargement d'une nouvelle page réinitialise l'analyse, car les trackers déjà chargés restent actifs.
- **Cookies tiers** : les `Set-Cookie` des CDN et des outils de consentement ne sont plus pénalisés. La popup liste les domaines concernés.
- **Popup** : pénalités affichées depuis le calcul réel (plus de valeurs en dur) ; message « rechargez la page » pour les onglets ouverts avant l'installation ; version lue dans le manifest. Passe d'accessibilité : icônes SVG au lieu d'emojis, contrastes relevés, infobulles accessibles au clavier, `aria-expanded`, score fixé en haut au défilement.
- **Libellé SST** : « Collecte server-side détectée ».

### Retiré
- Permission `tabs` (inutile, elle affichait l'avertissement « lire l'historique de navigation »).
- Content script injecté sur toutes les pages.

### Technique
- Logique d'analyse extraite en modules purs (`src/core/`), partagée par le service worker et la popup.
- Tests unitaires (Vitest), ESLint, CI GitHub Actions (lint, tests, build, `web-ext lint`, zips).
- Version unique dans `package.json`, injectée dans les manifests au build.
- `npm run package` produit les zips Chrome et Firefox dans `artifacts/`.
- Dépendances mises à jour (Vite 6, Vue 3.5.47, webextension-polyfill 0.12) : aucune vulnérabilité dans le code embarqué.
- Politique de confidentialité déplacée dans `docs/politique-confidentialite.html` et mise à jour.

## [1.1.0] — 2026-03

- Scoring basé sur l'impact, catégorie GAFAM, détection des CMP, avertissement SST, système de réputation, infobulles explicatives.

## [1.0.0]

- Extension autonome, scoring de base, Chrome + Firefox.
