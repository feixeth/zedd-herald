# Listing texts — English

## Name

ZeddHerald

## Short summary (132 characters max on Chrome; 250 max on Firefox)

A mirror of the privacy of the sites you visit: an explainable score, computed locally, no blocking.

## Description

ZeddHerald shows you what websites do with your privacy, without blocking anything.

Each page gets a score out of 100. Every point taken off is tied to a specific domain: ad networks, social networks, analytics, fingerprinting, third-party cookies. You see who is contacted, when, and what it costs.

WHAT ZEDDHERALD SHOWS YOU
• The page's trackers, by kind: big ad platforms (Google, Meta, Amazon…), ad networks, social networks, analytics, marketing.
• What loads before your very first click.
• Whether your cookie refusal is respected: click "Reject" in the banner, and ZeddHerald flags the trackers contacted anyway.
• Fingerprinting actually observed on the page (canvas, graphics card, audio, fonts), with the script doing it.
• The headquarters country of the companies present.
• A full report, to copy as Markdown or print.

THE JOURNAL, IF YOU WANT
Off by default. Turned on, it keeps per site and per day the score and the players present: who follows you most, on which sites, the least respectful sites. Pause, excluded sites, JSON or CSV export. Never a full address, nothing in private browsing.

100% LOCAL
No account, no server, no usage statistics. The tracker lists ship with the extension: nothing is downloaded while you browse.

A SCORE THAT EXPLAINS ITSELF
The scoring rules are public (Methodology page, in French). The lists come from the DuckDuckGo Tracker Blocklist, completed for French and European players.

WHAT ZEDDHERALD DOES NOT DO
It does not block: it can run alongside your blocker. It does not judge whether a website is lawful. It cannot see collection done by the website's server, but it warns when the score may be underestimated.

Free software (Apache 2.0), made by ZEDD in Grenoble, France.

## Privacy (Chrome "Privacy practices" tab)

**Single purpose**
Show a privacy score for the page being visited, explained by the trackers, fingerprinting and third-party cookies it uses, computed locally.

**Permission justifications**

- `webRequest`: see the addresses of the page's requests (third-party domains, cookies set by third parties) to compare them with the tracker list shipped with the extension. No request is modified or blocked.
- `webNavigation`: know when a new page starts, to reset its analysis.
- `storage`: keep each tab's analysis while the extension is suspended, the settings and, if turned on, the local journal.
- Access to all sites (`<all_urls>`): any visited site can be analysed; the page scripts detect the first click, the choice in a cookie banner and fingerprinting techniques.
- Content scripts: see above; they read neither page content nor input, and report only to the extension, inside the browser.

**Remote code**: no. All code is in the package.

**User data collected**: none. Nothing leaves the browser. Tick the three certifications.

**Privacy policy**: `https://feixeth.github.io/zedd-herald/politique-confidentialite.html` (once GitHub Pages is on).

## Firefox: note for reviewers

The code is bundled with Vite (Vue 3). Source archive attached; to rebuild: Node.js 22.12+, `npm ci`, `npm run build:firefox`, output in `dist/firefox/`. The `dns` permission reveals site subdomains disguised (CNAME) as trackers; it only resolves names the browser has just contacted. The extension sends no data.
