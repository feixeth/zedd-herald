# Changelog

Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/). Versions selon [SemVer](https://semver.org/lang/fr/).

## [1.9.0] — 2026-12

Version « pro » : prête à être publiée et à être relue par d'autres.

### Ajouté
- **Page d'accueil** à l'installation : ce que l'extension fait et ne fait pas, comment commencer, activation du journal en un clic, liens vers la méthodologie et la politique de confidentialité.
- **Thème clair** : suit le système, ou se choisit dans « Mon journal » (système, clair, sombre). Toutes les couleurs passent par des variables de thème ; l'impression reste claire.
- **Page Méthodologie** (`docs/methodologie.html`) : ce qui est observé, chaque pénalité, les niveaux, ce qui est signalé sans pénalité, les listes, les limites, l'historique des règles. Un test vérifie qu'elle donne exactement les valeurs du code. Elle est livrée avec l'extension, comme la politique de confidentialité.
- **Tests de bout en bout** dans le dépôt (`tests/e2e/`, `npm run test:e2e`) et dans la CI : l'extension compilée dans Chrome et Firefox, de l'installation au journal, avec un audit des contrastes de chaque page dans les deux thèmes.
- **Fiches des stores** (`store/`) : procédure Chrome Web Store, addons.mozilla.org et Edge, textes FR/EN, justification des permissions, captures 1280×800 et vignette générées par `npm run store:assets`, archive des sources pour Firefox dans `npm run package`.
- **Mise à jour mensuelle des listes** : un workflow ouvre chaque mois une pull request avec la nouvelle liste DuckDuckGo et son effet sur les scores.
- **Logo ZEDD** : le Z de ZEDD devient l'icône de l'extension (tuile sombre, barre bleue, 16 à 128 px, générées par `npm run icons`) et remplace le bouclier dans les en-têtes ; le logo complet signe le pied des pages (« par ZEDD »), des pages de documentation et de la vignette des stores.

### Corrigé
- Contrastes : textes secondaires, rouge des pénalités et badge CMP relevés au niveau WCAG AA (4,5:1) dans les deux thèmes ; les lignes sans pénalité et les domaines neutres ne sont plus atténués par une opacité qui rendait leur texte peu lisible.
- Les règles d'URL des listes s'appliquaient mal à une adresse avec un port explicite (`site.net:8443/…`) : le port est ignoré.

### Technique
- `puppeteer-core` 26 en dépendance de développement (tests de bout en bout, captures).
- 126 tests unitaires, 12 tests de bout en bout (6 par navigateur).

## [1.8.0] — 2026-12

Version « qui et où » : qui vous a vu, sur quels sites, et de quel pays il relève.

### Ajouté
- **Fiches acteurs** dans le journal : un clic sur un acteur liste les sites où il était présent, les plus visités d'abord ; un clic sur un site ouvre son évolution. Tous les acteurs sont accessibles (« Voir les N acteurs »), plus seulement les 12 premiers.
- **Pays du siège** : table tenue à la main de 253 entreprises (`src/lists/countries.json`), un produit « X (Parent) » héritant du pays du parent. Le journal compte les acteurs par pays et affiche la part établie hors UE/EEE (avec la part des États-Unis) ; le rapport d'une page affiche « Sièges des acteurs : États-Unis 3 · France 1 », repris dans l'export Markdown ; chaque acteur du détail porte son pays.
- **Nouveaux ces 7 derniers jours** : les acteurs rencontrés pour la première fois cette semaine, absents de tout le journal avant (carte masquée tant que le journal a moins d'une semaine).
- **Pause du journal** : une heure ou jusqu'à minuit, avec un bandeau et un bouton « Reprendre ». Une page ouverte pendant la pause n'est pas notée, même si elle reste ouverte après.
- **Sites exclus** : depuis la fiche d'un site (confirmation en deux clics) ou par saisie (« https://www.mabanque.fr/… » devient « mabanque.fr »). Le site n'est plus noté, ses données sont effacées, et un import ne le fait pas revenir.

### Technique
- `src/core/where.js` (pays, regroupement, parts) et, dans `journal.js`, `isRecorded`, `pauseEnd`, `removeDomain`, `newActors`, `normalizeExcluded` : logique pure, testée (118 tests).
- Noms de pays par `Intl.DisplayNames`, dans la langue de l'interface.
- Vérifié de bout en bout dans Chrome et Firefox 162.

## [1.7.0] — 2026-12

Version « comportement » : ce que les scripts font, pas seulement qui ils sont.

### Ajouté
- **Empreinte observée.** Un observateur, exécuté dans la page avant ses scripts, repère quatre techniques de fingerprinting : texte dessiné dans un canvas puis relu, lecture du modèle de carte graphique (WebGL), rendu audio hors écran, sondage de nombreuses polices. Chaque observation est rattachée au script qui l'a faite (« criteo.net : carte graphique, audio »). Elle déclenche la pénalité fingerprinting existante (−25, une seule fois) et s'affiche dans la ligne, avec un badge « Empreinte observée ».
- Un script d'un service neutre (Cloudflare, captcha, CDN) est signalé sans pénalité, comme outil de sécurité probable ; un appel dont le navigateur masque l'origine est signalé « script non identifié », sans pénalité.
- **Démasquage CNAME sous Firefox** : les sous-domaines du site sont résolus (`browser.dns`), un tracker déguisé en first-party est révélé même absent de la liste statique. Nouvelle permission `dns`, Firefox uniquement.
- Journal : l'empreinte observée compte dans « fingerprinting » et ses auteurs parmi les acteurs.

### Technique
- L'observateur n'altère rien : les fonctions d'origine sont appelées telles quelles (Proxy), `toString()` renvoie toujours le code natif, et un graphique exporté sans texte n'est pas pris pour une empreinte.
- `src/content/behavior.js` (monde de la page) et `behavior-core.js` (logique pure, testée) ; les deux scripts de page sont isolés dans une fonction à la compilation. État v6 (`observed`).
- Détails dans le rapport : les badges des domaines passent à la ligne sur une largeur de popup.
- 107 tests. Vérifié de bout en bout dans Chrome et Firefox 162.

## [1.6.0] — 2026-12

Version « consentement » : votre refus de cookies est-il respecté ?

### Ajouté
- **Le test du refus.** Un clic sur « Refuser » ou « Accepter » dans un bandeau de cookies est repéré : boutons de Didomi, OneTrust, Axeptio, Cookiebot, Usercentrics, Sourcepoint, tarteaucitron, CookieYes, TrustArc, Complianz, iubenda, consentmanager, Google Funding Choices, ou à défaut libellé du bouton dans un bandeau (français, anglais, allemand, espagnol, italien). Les bandeaux dans un cadre (Sourcepoint…) sont couverts.
- **Nouvelle ligne de score « Respect de votre refus » (−15).** Trackers publicitaires, sociaux, marketing ou inconnus contactés après un refus. Chaque tracker concerné porte la mention « après refus » dans toutes les lignes ; la mesure d'audience, l'anti-fraude et les cookies déposés après le refus sont listés sans pénalité.
- **Encart dans la popup et le rapport** : refus ignoré, respecté en partie, respecté, cookies acceptés, ou astuce « Testez le refus » quand un bandeau est présent.
- **Choix retenu par site** le temps de la session (`storage.session`, jamais en navigation privée), pour les pages suivantes où le bandeau ne réapparaît pas.
- Journal : refus et refus ignoré par site, tuile « Sites qui ignorent votre refus », colonnes CSV `refused` et `refusal_ignored`. Export Markdown : section « Consentement ».

### Technique
- `src/content/consent.js` (logique pure, testée) inclus dans le script de page, qui tourne désormais dans tous les cadres ; le script compilé est isolé dans une fonction.
- État v5 (`consent`, `cookiesAfterRefusal`, `afterRefusal` par tracker). `privacy-mgmt.com` (Sourcepoint) ajouté aux outils de consentement.
- 95 tests. Vérifié de bout en bout dans Chrome et Firefox 162.

## [1.5.0] — 2026-12

Version « journal » : le miroir à l'échelle de votre navigation, sans rien envoyer.

### Ajouté
- **Journal local, désactivé par défaut.** Une fois activé, il note par site et par jour : visites, score, acteurs présents, quelques indicateurs. Jamais d'URL complète, rien en navigation privée, conservation réglable (30, 90 ou 365 jours) avec purge automatique, suppression en un clic.
- **Page « Mon journal »** (lien dans la popup, et page d'options de l'extension) : sites visités, score moyen, part des sites avec un GAFAM publicitaire ou qui pistent avant toute interaction, **qui vous suit le plus** (« présent sur 71 % des sites visités »), sites les moins et les plus respectueux, évolution de chaque site jour par jour. Périodes 7 jours, 30 jours ou tout.
- **Export JSON et CSV, import JSON** du journal. Le format JSON (`zeddherald-journal`, version 1) est celui que la synchronisation Nextcloud réutilisera. L'import valide le fichier, ne garde que les champs connus et ne double rien quand on réimporte le même fichier. Le CSV neutralise les formules de tableur.

### Corrigé
- La requête du document principal d'une nouvelle page était comptée dans la page précédente, comme un domaine tiers, juste avant le changement de page (présent depuis la v1.0, sans effet sur le score final mais visible un instant dans la popup). Elle est désormais ignorée : l'analyse de la nouvelle page démarre à son affichage.

### Technique
- `src/core/journal.js` (pur, testé), `src/background/journal.js` (écriture groupée toutes les 2 s), page `src/journal/`.
- Politique de confidentialité mise à jour : première donnée écrite sur le disque, uniquement sur activation.
- 83 tests.
- Vérifié de bout en bout dans Chrome et dans Firefox 162 (analyse, interaction, rapport, journal, import, suppression). Dans Firefox, les réglages et l'import du journal échouaient en silence (objets réactifs de Vue non clonables par `storage`) : corrigé avant publication.

## [1.4.0] — 2026-12

Version « lisible » : chaque point perdu s'explique, en français ou en anglais.

### Ajouté
- **« Pourquoi ce score »** : chaque ligne du détail se déplie et montre les domaines en cause, les points que chacun coûte, la règle appliquée (dégressivité, plafond, pénalité unique) et ce que le critère signifie. Les infobulles « ℹ » sont remplacées par ce dépliant, plus accessible.
- **« Chargé avant votre première interaction »** : un script de page minimal note l'heure du premier clic ou de la première frappe ; les trackers chargés avant sont signalés. Aucune lecture du consentement : c'est un repère, pas un constat.
- **Rapport complet** d'un onglet (lien dans la popup) : page large qui suit l'onglet en direct, avec **copie en Markdown** et **impression / PDF** (feuille de style claire dédiée).
- **Interface en anglais** : la langue suit celle du navigateur (français ou anglais, anglais par défaut). Nom et description de l'extension traduits, raisons de « réputation » bilingues.
- Avertissement CNAME distinct de l'avertissement server-side, avec le domaine du tracker.

### Modifié
- Rapport découpé en composants (`ScoreRing`, `PenaltyRow`, `DomainList`, `InfoTip`) et piloté par `src/core/explain.js`, qui rattache chaque point perdu à un domaine. Un test vérifie que la somme des explications redonne exactement le score de chaque site du banc.
- Thème par variables CSS, partagé par la popup et la page de rapport.
- Erreurs de l'analyse HAR traduites.

### Technique
- `src/core/export.js` (Markdown, testé), `src/i18n.js`, `_locales/fr` et `_locales/en` (tests de parité des clés et de couverture du code).
- État d'onglet en version 4 (horodatage des trackers, champ `interaction`, champ `cname`).
- 71 tests.

## [1.3.0] — 2026-12

Version « juste » : le score s'appuie sur une liste reconstruite, vérifiée sur des sites réels.

### Ajouté
- **Analyse d'un fichier HAR** : page de l'extension (lien en bas de la popup) qui produit le même rapport à partir d'un export de l'onglet Réseau, entièrement hors ligne. Signale les exports « assainis » sans `Set-Cookie`.
- **Propriétaire de chaque domaine** (Google, Meta, Criteo…) et mention « même propriétaire que le site ». Les trackers du groupe ne sont pas exemptés pour autant.
- **Règles par URL** pour les domaines mixtes : sur `google.com`, reCAPTCHA reste neutre, `/pagead/` compte comme tracker ; FingerprintJS servi par jsDelivr est détecté.
- **Démasquage CNAME** : un sous-domaine du site qui pointe vers un tracker connu est compté et signalé (« Collecte first-party camouflée »).
- Ligne **« Autres trackers »** dans le détail du score : ces points perdus n'étaient expliqués nulle part.
- Sections repliées **« CDN et services neutres »** et **« Autres domaines tiers »** (non classés, non pénalisés).
- Version de la liste affichée dans la popup.

### Modifié
- **Liste reconstruite** par `npm run lists:build` depuis la DuckDuckGo Tracker Blocklist (snapshot daté) et `lists/overrides.json` (ajouts FR/UE de la v1.1, corrections commentées).
- **Fingerprinting recalibré** : la pénalité ne vise plus que les vrais fournisseurs d'empreinte navigateur (FingerprintJS, ThreatMetrix, iovation, DataDome, HUMAN…). Cloudflare, Shopify, Hotjar, Taboola, HubSpot, Klaviyo… retrouvent leur vraie catégorie, ou deviennent neutres.
- **Catégories** déduites des catégories et propriétaires DuckDuckGo : GAFAM = Google, Meta, Amazon, Microsoft, ByteDance ; LinkedIn, Pinterest, Snap, X, Reddit = pixels sociaux ; HubSpot, Klaviyo, Mailchimp, Brevo… = marketing.
- **Public Suffix List** (`tldts`) : `*.gouv.fr`, `*.myshopify.com`, `*.github.io`, `*.cloudfront.net`… sont découpés correctement.
- Recherche par **hostname complet puis domaines parents** (les entrées par sous-domaine sont enfin utilisées).
- « X domaines tiers » compte bien des domaines distincts (c'était le nombre de requêtes).
- Rapport extrait dans un composant partagé (`ScoreReport.vue`) par la popup et la page HAR.

### Technique
- Banc de régression : 8 sites réels capturés (`npm run capture`, Chrome for Testing + extension d'enregistrement), rejoués à chaque `npm test` avec instantané et garde-fous. Les sites protégés contre les navigateurs automatisés s'ajoutent depuis un HAR (`npm run capture:har`).
- Licence des données documentée (`lists/LICENSE.md`, CC BY-NC-SA 4.0) et attribution dans le README et la page HAR.
- 55 tests.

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
