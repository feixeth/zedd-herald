# ZeddHerald

**Un journal de confidentialité personnel. Pas un bloqueur. Un miroir.**

Développé par Félix De Gaudenzi — [ZEDD](https://zedd.fr)

---

## Pourquoi ce projet existe

La plupart des outils privacy se concentrent sur le blocage. Ils interceptent, filtrent, suppriment. C'est utile, mais ça cache le problème plutôt que de l'exposer.

ZeddHerald part d'une intention différente : montrer ce qui se passe réellement quand tu navigues. Pas pour te faire peur, pas pour tout bloquer — juste pour savoir. Chaque site que tu visites charge des dizaines de ressources tierces. Des trackers, des pixels publicitaires, des scripts de fingerprinting. Tout ça se passe en arrière-plan, silencieusement, pendant que tu lis ton contenu.

Ce projet, c'est une façon de mettre des chiffres sur ce que tu ressens intuitivement.

---

## Ce que ça fait (v1.9)

L'extension analyse chaque page que tu visites en temps réel et attribue un score de confidentialité entre 0 et 100.

Le score se calcule à partir de plusieurs critères, pondérés par **impact réel** plutôt que par catégorie technique :

- Trackers publicitaires GAFAM (Google Ads, Amazon Ads, Meta, TikTok, Bing) — pénalité forte
- Fingerprinting : fournisseurs d'empreinte navigateur identifiés (FingerprintJS, ThreatMetrix, DataDome…) **et empreinte observée sur la page** (canvas, carte graphique, audio, polices), avec le script qui la prend — pénalité fixe sévère
- Pixels sociaux (Facebook, Instagram, Snap…)
- Trackers pub programmatiques, analytics, marketing / CRM, autres pisteurs non catégorisés
- Tag managers et leur risque indirect
- Cookies tiers posés par des domaines externes (hors CDN et outils de consentement)
- Absence de HTTPS
- Réputation du domaine visité — pour les sites qui collectent massivement en first-party (Amazon, Google sur leurs propres pages)

Le système de pénalités est dégressif par catégorie : le premier tracker pub coûte plus cher que le cinquième. Un site avec quinze trackers n'est pas forcément pire qu'un site avec trois — c'est nuancé par conception.

| Score | Catégorie |
|-------|-----------|
| 80 — 100 | Clean |
| 60 — 79 | Moderate |
| 30 — 59 | Intrusive |
| 0 — 29 | Aggressive |

Les CDN et services neutres (Cloudflare, jsDelivr, Shopify, polices, paiement…) sont exclus des pénalités. Pour les domaines mixtes, seules certaines URL comptent : sur `google.com`, reCAPTCHA reste neutre mais `/pagead/` est un tracker publicitaire. Les outils de consentement RGPD (Didomi, OneTrust, Axeptio, Cookiebot…) sont identifiés et affichés en informatif, sans pénalité — ce sont des outils de conformité, pas des trackers.

L'extension détecte également le **server-side tagging** (TagCommander SST, GTM Server-Side, Tealium…) et les **sous-domaines du site qui pointent (CNAME) vers un tracker connu**, puis affiche un avertissement lorsque le score pourrait être sous-estimé : certains sites déclenchent leurs trackers côté serveur ou sous leur propre nom de domaine. Sous Firefox, ces sous-domaines sont résolus pendant la navigation : un tracker déguisé est démasqué même s'il manque à la liste.

**Empreinte observée.** Un observateur surveille, dans la page, quatre techniques d'empreinte : texte dessiné dans un canvas puis relu, lecture du modèle de carte graphique (WebGL), rendu audio hors écran, sondage de nombreuses polices. Il note le script qui les emploie (« criteo.net : carte graphique, audio »). Il ne modifie rien : les fonctions d'origine sont appelées telles quelles et gardent leur apparence. Un script d'un service neutre (Cloudflare, captcha) est signalé sans pénalité, comme outil de sécurité probable.

Chaque tracker est affiché avec son **propriétaire** (Google, Meta, Criteo…), avec la mention « même propriétaire que le site » le cas échéant : la régie d'Amazon sur amazon.fr reste comptée, mais c'est dit.

**Pourquoi ce score ?** Chaque ligne du détail se déplie : domaines en cause, points coûtés par chacun, règle appliquée (dégressivité, plafond, pénalité unique). Le score n'a pas de part cachée : la somme des lignes redonne exactement les points perdus.

Les trackers **chargés avant votre première interaction** (premier clic ou première frappe sur la page) sont signalés.

**Le test du refus.** Quand vous cliquez sur « Refuser » (ou « Accepter ») dans un bandeau de cookies, ZeddHerald le repère : boutons des outils courants (Didomi, OneTrust, Axeptio, Cookiebot, Usercentrics, Sourcepoint, tarteaucitron…), sinon libellé du bouton dans un bandeau. Si des trackers publicitaires, sociaux ou marketing sont contactés après votre refus, le site perd 15 points (« Respect de votre refus ») et chaque tracker concerné porte la mention « après refus ». La mesure d'audience et l'anti-fraude sont signalées sans pénalité, parce qu'elles peuvent être exemptées de consentement. Votre choix est retenu par site le temps de la session (en mémoire, jamais en navigation privée) pour les pages suivantes, où le bandeau ne réapparaît pas. C'est un indicateur fondé sur le bouton cliqué, pas un constat d'infraction.

Le **rapport complet** d'un onglet s'ouvre depuis la popup : il se copie en Markdown (ticket, mail, note) ou s'imprime en PDF. Une page **« Analyser un fichier HAR »** produit le même rapport à partir d'un export de l'onglet Réseau, hors ligne.

L'interface est en **français ou en anglais**, selon la langue du navigateur, en **thème clair ou sombre** (comme le système, ou au choix dans « Mon journal »). À l'installation, une **page d'accueil** explique en trente secondes ce que l'extension fait et ne fait pas. Les règles du score sont publiques : [Méthodologie](docs/methodologie.html).

### Le journal (désactivé par défaut)

Activé depuis la page **« Mon journal »**, il garde dans le navigateur, par site et par jour, le nombre de visites, le score et les acteurs présents. Jamais d'adresse complète, rien en navigation privée, conservation de 30, 90 ou 365 jours, suppression en un clic. La page montre **qui vous suit le plus** (« Google présent sur 71 % des sites visités »), les sites les moins et les plus respectueux, et l'évolution de chacun. Le journal s'exporte en JSON ou CSV et se réimporte (JSON).

**Qui et où (v1.8).** Un clic sur un acteur ouvre sa fiche : les sites où il vous a vu. Chaque acteur porte le pays de son siège social, d'après une table tenue à la main (environ 250 entreprises) : la page compte les acteurs par pays et la part établie hors UE (« 43 % des acteurs rencontrés sont établis hors UE, dont 29 % aux États-Unis »). Le siège ne dit pas où sont stockées les données, mais quel droit s'applique à l'entreprise (le Cloud Act américain, par exemple). Le rapport d'une page affiche aussi ces pays. Une carte liste les **acteurs nouveaux de la semaine**, absents de tout le journal avant. On peut **mettre le journal en pause** (une heure, ou jusqu'à minuit) et **exclure un site** : il n'est plus noté, et ce qui avait été noté pour lui est effacé.

Tout est calculé localement. Aucune donnée ne quitte ton navigateur. Aucun serveur distant, aucune télémétrie, aucun compte.

---

## Scores terrain observés

*Mesurés le 10/12/2026 avec la v1.3 (liste du 2026-12-10), Chrome 143, **profil vierge, page d'accueil, sans interaction ni consentement**, 12 s après chargement. Ce sont les captures du banc de régression (`tests/fixtures/sites/`) : `npm test` les rejoue.*

| Site | Score | Verdict | Principales pénalités |
|------|-------|---------|-----------------------|
| wikipedia.org | 100 | Clean | — |
| spartoo.com | 97 | Clean | tag manager |
| service-public.fr | 96 | Clean | analytics |
| credit-agricole.fr | 93 | Clean | analytics, tag manager |
| lemonde.fr | 86 | Clean | 1 régie pub, analytics |
| amazon.fr | 65 | Moderate | réputation first-party, régie du groupe |
| allbirds.com (Shopify) | 26 | Aggressive | Google, Meta, pub, collecte via CNAME |
| king-jouet.com | 2 | Aggressive | fingerprinting (DataDome), 5 GAFAM, cookies tiers |

Avant consentement, la plupart des sites français chargent peu de trackers : c'est après le clic sur « Accepter » que le score se dégrade. Decathlon, Carrefour, Cdiscount, Kiabi, Feu Vert et Leboncoin bloquent les navigateurs automatisés : ils se mesurent à partir d'un HAR exporté à la main (`npm run capture:har`).

---

## Ce qui arrive ensuite (v2.0)

Le journal existe désormais en local (v1.5). La prochaine étape le synchronisera, si vous le souhaitez, avec une instance **Nextcloud** auto-hébergée via App Password, au même format JSON que l'export : un journal persistant d'un poste à l'autre, qui t'appartient entièrement.

L'idée est de garder la philosophie du projet intacte : aucune dépendance à un service externe, aucune donnée chez un tiers. Nextcloud parce que c'est auto-hébergé par définition.

---

## Stack technique

**Extension**
- Manifest V3
- Vue 3 (popup)
- webextension-polyfill (compatibilité Chrome + Firefox)
- tldts (Public Suffix List, embarquée)
- Vite

**Listes**
- Construites par `npm run lists:build` à partir de la [DuckDuckGo Tracker Blocklist](https://github.com/duckduckgo/tracker-blocklists) (snapshot daté dans `lists/sources/`)
- Corrigées et enrichies par `lists/overrides.json` : acteurs français et européens (Valiuz, Beyable, Commanders Act, AT Internet, Brevo, iAdvize, Probance…), fournisseurs de fingerprinting, réputation, corrections commentées
- Embarquées statiquement dans l'extension, avec leur version affichée dans la popup : l'extension ne télécharge jamais rien
- ~500 trackers, 25 fournisseurs de fingerprinting, 1 611 règles par URL, 745 domaines neutres, propriétaires de 5 000+ domaines
- Données sous licence **CC BY-NC-SA 4.0** (voir `lists/LICENSE.md`), code sous Apache 2.0

---

## Installation locale

```bash
git clone https://github.com/feixeth/zedd-herald
cd zedd-herald
npm install
npm run build:chrome   # ou build:firefox
```

Développement :

```bash
npm run dev:chrome     # rebuild automatique
npm test               # tests unitaires (Vitest)
npm run check          # lint + tests + build + web-ext lint
npm run test:e2e       # bout en bout, Chrome et Firefox (après npm run build)
npm run package        # zips Chrome et Firefox + archive des sources dans artifacts/
npm run store:assets   # captures et vignette des stores dans store/images/
npm run icons          # icônes de l'extension à partir du logo (src/brand.js)
```

Les tests de bout en bout chargent l'extension compilée dans un vrai Chrome et un vrai Firefox : analyse, refus de cookies, empreinte observée, journal, thèmes et contrastes. Ils cherchent Chrome for Testing dans le cache de puppeteer et Firefox installé, ou les chemins `ZH_CHROME` et `ZH_FIREFOX`. La CI les lance à chaque push. La publication sur les stores est décrite dans [`store/README.md`](store/README.md).

Listes et banc de régression :

```bash
npm run lists:fetch    # rafraîchit le snapshot DuckDuckGo (outil de dev)
npm run lists:build    # reconstruit src/lists/trackers.json
npm run capture        # recapture les sites de référence (Chrome for Testing)
npm run capture:har -- fichier.har site.fr   # ajoute un site depuis un HAR
npx vitest -u          # accepte les nouveaux scores après relecture du diff
```

La version est définie uniquement dans `package.json` et injectée dans les manifests au build.

Charge ensuite `dist/chrome/` dans `chrome://extensions` en mode développeur.

Pour Firefox : `dist/firefox/` via `about:debugging`.

---

## Structure du projet

```
src/
  background/
    service-worker.js     # Événements navigateur, persistance de session, badge
  core/                   # Logique pure, testée
    analyzer.js           # État d'une page, enregistrement des requêtes, score
    classify.js           # Classement d'une requête (règles, propriétaires, CNAME)
    replay.js             # Rejeu d'une capture ou d'un fichier HAR
    explain.js            # « Pourquoi ce score » : chaque point rattaché à un domaine
    where.js              # Qui et où : pays du siège des acteurs
    export.js             # Export Markdown
    journal.js            # Journal : fusion par site et par jour, synthèse, export/import
    rules.js              # Seuils, couleurs, pénalités (source unique)
    sst.js                # Indices de server-side tagging
    domain.js
  content/
    interaction.js        # Heure du premier clic, clic « Refuser » / « Accepter » dans un bandeau
    consent.js            # Reconnaissance des boutons de consentement (logique pure)
    behavior.js           # Observateur d'empreinte, dans le monde de la page (world: MAIN)
    behavior-core.js      # Règles de l'observateur (logique pure)
  components/             # Rapport : ScoreReport, PenaltyRow, DomainList, ScoreRing, InfoTip
  popup/                  # Popup
  report/                 # Rapport complet d'un onglet, analyse de fichier HAR
  journal/                # Page « Mon journal » (aussi page d'options)
  welcome/                # Page d'accueil, ouverte à l'installation
  i18n.js, theme.css, theme.js   # Traductions, couleurs des thèmes clair et sombre
_locales/                 # Traductions fr et en (mêmes clés, vérifié par les tests)
  lists/
    trackers.json         # Liste générée (ne pas éditer à la main)
    countries.json        # Pays du siège des entreprises (tenu à la main)
lists/
  overrides.json          # Corrections et ajouts manuels
  sources/ddg-tds.json    # Snapshot DuckDuckGo
scripts/                  # Construction des listes, captures
tests/                    # Vitest + banc de régression (fixtures/sites)
  e2e/                    # Bout en bout, Chrome et Firefox (node --test, puppeteer)
store/                    # Fiches des stores (textes fr/en, captures, procédure)
docs/                     # Livrées aussi dans l'extension
  politique-confidentialite.html
  methodologie.html       # Règles du score (vérifiées par les tests)
manifest.chrome.json
manifest.firefox.json
vite.config.js
```

---

## Limites connues

L'observation d'empreinte couvre quatre techniques courantes (canvas, WebGL, audio, polices). D'autres signaux (liste des polices par mesure de texte, capteurs, propriétés du navigateur) ne sont pas observés : un fingerprinting qui n'utilise que ceux-là passe par la seule liste de fournisseurs. Quand le navigateur masque l'origine d'un appel (pile vide), l'empreinte est signalée « script non identifié », sans pénalité.

Le server-side tagging est partiellement détectable — l'infrastructure TMS est visible, mais les tags effectivement déclenchés côté serveur restent invisibles. Le score peut donc être sous-estimé sur les sites qui utilisent cette architecture.

Le test du refus dépend du bouton cliqué : un bandeau inconnu au libellé inhabituel peut passer inaperçu, et un choix fait lors d'une session précédente (cookie du site) n'est pas connu de ZeddHerald tant que vous ne cliquez pas à nouveau.

Sur Firefox, Enhanced Tracking Protection bloque certaines requêtes avant que l'extension ne les voie. Les scores y sont généralement plus élevés qu'en réalité. Chrome est la référence de calibrage.

Les listes sont statiques et datées (date visible dans la popup). Elles sont mises à jour à chaque version via `npm run lists:fetch && npm run lists:build`, et le banc de régression montre l'effet sur les scores.

Les domaines absents de la liste sont affichés (« Autres domaines tiers ») mais pas pénalisés.

Les navigations internes d'une application web (SPA) ne réinitialisent pas l'analyse : le score reflète tout ce que le site a chargé depuis l'ouverture de la page.

Les onglets ouverts avant l'installation ou la mise à jour de l'extension doivent être rechargés pour être analysés.

---

## Roadmap

- [x] v1 — Extension standalone, scoring de base, Chrome + Firefox
- [x] v1.1 — Scoring intent-based, catégorie GAFAM, CMP, avertissement SST, système de réputation, infobulles explicatives
- [x] v1.2 — Fiabilité : cookies tiers sous Chrome, persistance MV3, SST first-party, permissions réduites, tests et CI
- [x] v1.3 — Justesse : Public Suffix List, listes reconstruites et recalibrées, propriétaires, règles par URL, CNAME, banc de régression, analyse de fichiers HAR
- [x] v1.4 — Lisibilité : « pourquoi ce score », chargé avant interaction, i18n FR/EN, export Markdown et PDF
- [x] v1.5 — Journal local (opt-in), « qui vous suit le plus », export JSON/CSV
- [x] v1.6 — Consentement : test du refus, trackers « après refus »
- [x] v1.7 — Comportement : fingerprinting observé, CNAME sous Firefox
- [x] v1.8 — Qui et où : fiches acteurs, pays des entreprises, pause et sites exclus
- [x] v1.9 — Pro : accueil, thème clair, méthodologie publique, tests de bout en bout en CI, fiches des stores
- [ ] v2.0 — Synchronisation Nextcloud (mise de côté pour l'instant)

---

## Auteur

Félix — développeur fullstack et consultant technique de [ZEDD](https://zedd.fr).

ZEDD est une agence de développement web basée à Grenoble, spécialisée en e-commerce, applications sur mesure et infrastructure technique.

---

*Ce projet est personnel. Il n'est pas affilié à Nextcloud, DuckDuckGo, ou aucun autre projet mentionné. Les données de classement sont dérivées de la DuckDuckGo Tracker Blocklist (CC BY-NC-SA 4.0).*


------------------------------------------------------------------------------------------------------------------------

# ZeddHerald — English

**A personal privacy journal. Not a blocker. A mirror.**

Developed by Félix De Gaudenzi — [ZEDD](https://zedd.fr)

---

## Why this project exists

Most privacy tools focus on blocking. They intercept, filter, and remove. That's useful, but it hides the problem rather than exposing it.

ZeddHerald was built with a different intention: showing what actually happens when you browse the web. Not to scare you, not to block everything — simply to know. Every website you visit loads dozens of third-party resources. Trackers, advertising pixels, fingerprinting scripts. All of this happens silently in the background while you're reading content.

This project is a way to put numbers on something you already intuitively feel.

---

## What it does (v1.9)

The extension analyzes every page you visit in real time and assigns a privacy score between 0 and 100.

The score is calculated using several criteria weighted by **actual impact** rather than technical categories:

- Big Tech advertising trackers (Google Ads, Amazon Ads, Meta, TikTok, Bing) — heavy penalty
- Fingerprinting: identified browser-fingerprinting vendors (FingerprintJS, ThreatMetrix, DataDome, etc.) **and fingerprinting observed on the page** (canvas, graphics card, audio, fonts), with the script taking it — severe fixed penalty
- Social media pixels (Facebook, Instagram, Snapchat, etc.)
- Programmatic advertising, analytics, marketing / CRM, and other uncategorised trackers
- Tag managers and their indirect privacy risk
- Third-party cookies set by external domains (excluding CDNs and consent tools)
- Missing HTTPS
- Domain reputation — for websites that heavily collect first-party data (Amazon, Google on their own properties)

The penalty system is progressive by category: the first advertising tracker costs more than the fifth. A website with fifteen trackers is not necessarily worse than a website with three — the model is intentionally nuanced.

| Score | Category |
| ------- | ----------- |
| 80 — 100 | Clean |
| 60 — 79 | Moderate |
| 30 — 59 | Intrusive |
| 0 — 29 | Aggressive |

Neutral CDNs and services (Cloudflare, jsDelivr, Shopify, fonts, payments, etc.) are excluded from penalties. For mixed domains only some URLs count: on `google.com`, reCAPTCHA stays neutral but `/pagead/` is an advertising tracker. GDPR consent platforms (Didomi, OneTrust, Axeptio, Cookiebot, etc.) are identified and displayed for informational purposes only, without penalties — they are compliance tools, not trackers.

The extension also detects **server-side tagging** (TagCommander SST, GTM Server-Side, Tealium, etc.) and **site subdomains that CNAME to a known tracker**, and displays a warning when the score may be underestimated: some websites fire their trackers server-side or under their own domain name. On Firefox, these subdomains are resolved while you browse: a disguised tracker is uncovered even when the list misses it.

**Observed fingerprinting.** An observer watches four fingerprinting techniques in the page: text drawn in a canvas then read back, reading the graphics card model (WebGL), offscreen audio rendering, probing many fonts. It records the script using them ("criteo.net: graphics card, audio"). It changes nothing: original functions are called as is and keep their appearance. A script from a neutral service (Cloudflare, captcha) is flagged without penalty, as a likely security tool.

Each tracker is shown with its **owner** (Google, Meta, Criteo, etc.), flagged "same owner as the site" when relevant: Amazon's ad network on amazon.fr still counts, but it is said.

**Why this score?** Each line of the breakdown expands: domains involved, points each one costs, rule applied (degressive steps, cap, one-off penalty). The score has no hidden part: the lines add up exactly to the points lost.

Trackers **loaded before your first interaction** (first click or keystroke on the page) are flagged.

**The refusal test.** When you click "Reject" (or "Accept") in a cookie banner, ZeddHerald notices it: buttons of common tools (Didomi, OneTrust, Axeptio, Cookiebot, Usercentrics, Sourcepoint, tarteaucitron…), otherwise the button label inside a banner. If advertising, social or marketing trackers are contacted after you refused, the site loses 15 points ("Respect for your refusal") and each tracker involved is marked "after refusal". Audience measurement and anti-fraud tools are flagged without penalty, as they can be exempt from consent. Your choice is kept per site for the session (in memory, never in private browsing) for later pages where the banner does not show again. It is an indicator based on the button you clicked, not a finding of infringement.

A tab's **full report** opens from the popup: copy it as Markdown (ticket, email, note) or print it to PDF. An **"Analyse a HAR file"** page produces the same report from a Network tab export, offline.

The interface is in **French or English**, following the browser language, in a **light or dark theme** (following the system, or chosen in "My journal"). On install, a **welcome page** explains in thirty seconds what the extension does and does not do. The scoring rules are public: [Methodology](docs/methodologie.html) (in French).

### The journal (off by default)

Turned on from the **"My journal"** page, it keeps in the browser, per site and per day, the number of visits, the score and the players present. Never a full address, nothing in private browsing, kept for 30, 90 or 365 days, deleted in one click. The page shows **who follows you most** ("Google present on 71% of sites visited"), the least and most respectful sites, and how each one changed. The journal exports to JSON or CSV and imports back (JSON).

**Who and where (v1.8).** Clicking a player opens its page: the sites where it saw you. Each player carries the country of its headquarters, from a hand-maintained table (about 250 companies): the page counts players by country and the share based outside the EU ("43% of the players met are based outside the EU, 29% in the United States"). Headquarters do not say where data is stored, but which law applies to the company (the US Cloud Act, for example). A page's report shows these countries too. A card lists the **players new this week**, absent from the whole journal before. You can **pause the journal** (one hour, or until midnight) and **exclude a site**: it is no longer recorded, and anything recorded for it is erased.

Everything is calculated locally. No data leaves your browser. No remote servers, no telemetry, no accounts.

---

## Real-world scores observed

*Measured on 2026-12-10 with v1.3 (list dated 2026-12-10), Chrome 143, **fresh profile, home page, no interaction and no consent**, 12 s after load. These are the regression bench captures (`tests/fixtures/sites/`), replayed by `npm test`.*

| Website | Score | Verdict | Main penalties |
|---------|-------|---------|----------------|
| wikipedia.org | 100 | Clean | — |
| spartoo.com | 97 | Clean | tag manager |
| service-public.fr | 96 | Clean | analytics |
| credit-agricole.fr | 93 | Clean | analytics, tag manager |
| lemonde.fr | 86 | Clean | 1 ad network, analytics |
| amazon.fr | 65 | Moderate | first-party reputation, own ad network |
| allbirds.com (Shopify) | 26 | Aggressive | Google, Meta, ads, CNAME collection |
| king-jouet.com | 2 | Aggressive | fingerprinting (DataDome), 5 Big Tech, third-party cookies |

Before consent, most French websites load few trackers: the score drops after clicking "Accept". Decathlon, Carrefour, Cdiscount, Kiabi, Feu Vert and Leboncoin block automated browsers: they are measured from a manually exported HAR (`npm run capture:har`).

---

## What's next (v2.0)

The journal now exists locally (v1.5). The next step will sync it, if you want, with a self-hosted **Nextcloud** instance using an App Password, in the same JSON format as the export: a persistent journal across devices that remains entirely under your control.

The goal is to preserve the project's philosophy: no dependency on external services and no data stored by third parties. Nextcloud was chosen because self-hosting is part of its DNA.

---

## Technical stack

**Extension**
- Manifest V3
- Vue 3 (popup)
- webextension-polyfill (Chrome + Firefox compatibility)
- tldts (Public Suffix List, embedded)
- Vite

**Lists**
- Built by `npm run lists:build` from the [DuckDuckGo Tracker Blocklist](https://github.com/duckduckgo/tracker-blocklists) (dated snapshot in `lists/sources/`)
- Corrected and enriched by `lists/overrides.json`: French and European actors (Valiuz, Beyable, Commanders Act, AT Internet, Brevo, iAdvize, Probance, etc.), fingerprinting vendors, reputation, commented corrections
- Embedded statically in the extension, with their version shown in the popup: the extension never downloads anything
- ~500 trackers, 25 fingerprinting vendors, 1,611 URL rules, 745 neutral domains, owners of 5,000+ domains
- Data licensed **CC BY-NC-SA 4.0** (see `lists/LICENSE.md`), code under Apache 2.0

---

## Local installation

```bash
git clone https://github.com/feixeth/zedd-herald
cd zedd-herald
npm install
npm run build:chrome   # or build:firefox
```

Development:

```bash
npm run dev:chrome     # auto rebuild
npm test               # unit tests (Vitest)
npm run check          # lint + tests + build + web-ext lint
npm run test:e2e       # end to end, Chrome and Firefox (after npm run build)
npm run package        # Chrome and Firefox zips + source archive in artifacts/
npm run store:assets   # store screenshots and tile in store/images/
npm run icons          # extension icons from the logo (src/brand.js)
```

End-to-end tests load the built extension in a real Chrome and a real Firefox: analysis, cookie refusal, observed fingerprinting, journal, themes and contrast. They look for Chrome for Testing in the puppeteer cache and the installed Firefox, or the `ZH_CHROME` and `ZH_FIREFOX` paths. CI runs them on every push. Store publishing is described in [`store/README.md`](store/README.md) (in French).

Lists and regression bench:

```bash
npm run lists:fetch    # refresh the DuckDuckGo snapshot (dev tool)
npm run lists:build    # rebuild src/lists/trackers.json
npm run capture        # re-capture the reference sites (Chrome for Testing)
npm run capture:har -- file.har site.com     # add a site from a HAR
npx vitest -u          # accept new scores after reviewing the diff
```

The version lives only in `package.json` and is injected into the manifests at build time.

Then load `dist/chrome/` in `chrome://extensions` using Developer Mode.

For Firefox: load `dist/firefox/` via `about:debugging`.

---

## Project structure

```text
src/
  background/
    service-worker.js     # Browser events, session persistence, badge
  core/                   # Pure, tested logic
    analyzer.js           # Page state, request recording, score
    classify.js           # Request classification (rules, owners, CNAME)
    replay.js             # Replay of a capture or HAR file
    explain.js            # "Why this score": every point tied to a domain
    where.js              # Who and where: players' headquarters country
    export.js             # Markdown export
    journal.js            # Journal: per site and day merge, summary, export/import
    rules.js              # Thresholds, colours, penalties (single source)
    sst.js                # Server-side tagging hints
    domain.js
  content/
    interaction.js        # Time of the first click, "Reject" / "Accept" click in a banner
    consent.js            # Consent button recognition (pure logic)
    behavior.js           # Fingerprinting observer, in the page's world (world: MAIN)
    behavior-core.js      # Observer rules (pure logic)
  components/             # Report: ScoreReport, PenaltyRow, DomainList, ScoreRing, InfoTip
  popup/                  # Popup
  report/                 # Full tab report, HAR file analysis
  journal/                # "My journal" page (also the options page)
  welcome/                # Welcome page, opened on install
  i18n.js, theme.css, theme.js   # Translations, light and dark theme colours
_locales/                 # fr and en translations (same keys, checked by tests)
  lists/
    trackers.json         # Generated list (do not edit by hand)
    countries.json        # Companies' headquarters country (hand-maintained)
lists/
  overrides.json          # Manual corrections and additions
  sources/ddg-tds.json    # DuckDuckGo snapshot
scripts/                  # List building, captures
tests/                    # Vitest + regression bench (fixtures/sites)
  e2e/                    # End to end, Chrome and Firefox (node --test, puppeteer)
store/                    # Store listings (fr/en texts, screenshots, procedure)
docs/                     # Also shipped inside the extension
  politique-confidentialite.html
  methodologie.html       # Scoring rules (checked by the tests)
manifest.chrome.json
manifest.firefox.json
vite.config.js
```

---

## Known limitations

Fingerprinting observation covers four common techniques (canvas, WebGL, audio, fonts). Other signals (font lists via text measurement, sensors, browser properties) are not observed: fingerprinting relying only on those goes through the vendor list alone. When the browser hides where a call comes from (empty stack), the fingerprint is flagged "unidentified script", without penalty.

Server-side tagging is only partially detectable. The TMS infrastructure can be identified, but the actual tags executed server-side remain invisible. Scores may therefore be underestimated on websites using this architecture.

The refusal test depends on the button you click: an unknown banner with an unusual label can go unnoticed, and a choice made in an earlier session (site cookie) is not known to ZeddHerald until you click again.

On Firefox, Enhanced Tracking Protection blocks certain requests before the extension can observe them. Scores are generally higher than reality. Chrome is used as the calibration reference.

Lists are static and dated (date shown in the popup). They are refreshed with each release via `npm run lists:fetch && npm run lists:build`, and the regression bench shows the effect on scores.

Domains missing from the list are shown ("Other third-party domains") but not penalised.

In-app navigations (SPA) do not reset the analysis: the score reflects everything the site has loaded since the page was opened.

Tabs opened before the extension was installed or updated must be reloaded to be analysed.

---

## Roadmap

- [x] v1 — Standalone extension, basic scoring, Chrome + Firefox
- [x] v1.1 — Intent-based scoring, Big Tech category, CMP detection, SST warning, reputation system, explanatory tooltips
- [x] v1.2 — Reliability: Chrome third-party cookies, MV3 persistence, first-party SST, fewer permissions, tests and CI
- [x] v1.3 — Accuracy: Public Suffix List, rebuilt and recalibrated lists, owners, URL rules, CNAME, regression bench, HAR file analysis
- [x] v1.4 — Readability: "why this score", loaded before interaction, FR/EN i18n, Markdown and PDF export
- [x] v1.5 — Local journal (opt-in), "who follows you most", JSON/CSV export
- [x] v1.6 — Consent: the refusal test, trackers "after refusal"
- [x] v1.7 — Behaviour: observed fingerprinting, CNAME on Firefox
- [x] v1.8 — Who and where: player pages, company countries, pause and excluded sites
- [x] v1.9 — Pro: welcome page, light theme, public methodology, end-to-end tests in CI, store listings
- [ ] v2.0 — Nextcloud sync (set aside for now)

---

## Author

Félix — Full-stack developer and technical consultant at [ZEDD](https://zedd.fr).

ZEDD is a web development agency based in Grenoble, France, specializing in e-commerce, custom applications, and technical infrastructure.

---

*This project is personal. It is not affiliated with Nextcloud, DuckDuckGo, or any other project mentioned above. Tracker classification data is derived from the DuckDuckGo Tracker Blocklist (CC BY-NC-SA 4.0).*