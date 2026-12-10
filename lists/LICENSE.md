# Licence des données de listes

Le code de ZeddHerald est sous licence Apache 2.0 (voir `LICENSE` à la racine).

Les **données** de classement des domaines ont une licence différente :

- `lists/sources/ddg-tds.json` est un snapshot de la **DuckDuckGo Tracker Blocklist**
  (<https://github.com/duckduckgo/tracker-blocklists>), © Duck Duck Go, Inc.,
  sous licence [Creative Commons Attribution-NonCommercial-ShareAlike 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
- `src/lists/trackers.json` est **dérivé** de ces données (correspondance de catégories,
  corrections et ajouts de `lists/overrides.json`). Il est donc distribué sous la même
  licence **CC BY-NC-SA 4.0**.
- `lists/overrides.json` (corrections et ajouts FR/UE de ZeddHerald) est également
  placé sous CC BY-NC-SA 4.0 pour rester compatible.

Conséquences pratiques : attribution obligatoire, pas d'usage commercial de la liste,
partage des modifications sous la même licence. ZeddHerald est distribué gratuitement,
sans publicité ni collecte. Pour un usage commercial de la liste, DuckDuckGo propose
une licence dédiée (voir leur dépôt).
