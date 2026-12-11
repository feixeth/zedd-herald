# Publication sur les stores

Tout ce qu'il faut pour publier ZeddHerald sur le **Chrome Web Store**, **addons.mozilla.org** (Firefox) et **Edge Add-ons**. Les comptes développeur et l'envoi des fichiers restent à faire à la main : aucun script ne publie.

## 1. Préparer les fichiers

```bash
npm ci
npm run check            # lint, tests, build, web-ext lint
npm run test:e2e         # bout en bout, Chrome et Firefox
npm run package          # artifacts/ : zips Chrome et Firefox + archive des sources
npm run store:assets     # store/images/ : captures 1280×800 et vignette 440×280 (fr, en)
```

| Fichier | Pour |
|---|---|
| `artifacts/zeddherald-<version>-chrome.zip` | Chrome Web Store et Edge Add-ons |
| `artifacts/zeddherald-<version>-firefox.zip` | addons.mozilla.org |
| `artifacts/zeddherald-<version>-source.zip` | addons.mozilla.org (code source, voir § 3) |
| `store/images/*-1..4-*.png` | Captures d'écran (1280×800) |
| `store/images/*-promo-440x280.png` | Vignette promotionnelle Chrome |
| `icons/icon_128.png` | Icône de la fiche |

Les textes des fiches sont dans [`textes-fr.md`](textes-fr.md) et [`texts-en.md`](texts-en.md).

## 2. Politique de confidentialité en ligne

Les trois stores demandent une **adresse publique** pour la politique de confidentialité. Le plus simple : activer GitHub Pages sur le dépôt (Settings → Pages → branche `main`, dossier `/docs`). Les adresses deviennent :

- `https://feixeth.github.io/zedd-herald/politique-confidentialite.html`
- `https://feixeth.github.io/zedd-herald/methodologie.html`

Les deux pages sont aussi livrées dans l'extension (lien depuis l'accueil), consultables hors ligne.

## 3. Chrome Web Store

1. Compte développeur (frais d'inscription unique) sur https://chrome.google.com/webstore/devconsole.
2. **Nouvel élément** → envoyer le zip Chrome.
3. **Fiche** : textes, langue par défaut français, ajouter l'anglais ; captures et vignette de la langue correspondante ; catégorie « Confidentialité et sécurité » si elle est proposée, sinon « Outils ».
4. **Pratiques de confidentialité** : objectif unique, justification de chaque permission, pas de code distant, aucune donnée collectée (réponses prêtes dans les fichiers de textes, § « Confidentialité »).
5. Soumettre pour examen. `<all_urls>` et `webRequest` allongent souvent l'examen de quelques jours.

## 4. addons.mozilla.org (Firefox)

1. Compte sur https://addons.mozilla.org/developers/ (gratuit).
2. **Soumettre un nouveau module** → « Sur ce site » → envoyer le zip Firefox.
3. Le code est assemblé par Vite : Mozilla demande **le code source** et la façon de le reconstruire. Envoyer `zeddherald-<version>-source.zip` avec la note de reconstruction suivante :

   > Node.js 22.12 ou plus récent, npm 10. Dans l'archive : `npm ci` puis `npm run build:firefox`. Le résultat est dans `dist/firefox/`, identique au zip envoyé. Aucun outil propriétaire, aucune variable d'environnement.

4. Licence : Apache 2.0. Catégorie : « Confidentialité et sécurité ».
5. Collecte de données : le manifeste déclare déjà « aucune » (`data_collection_permissions`).

## 5. Edge Add-ons

1. Compte sur https://partner.microsoft.com/dashboard/microsoftedge (gratuit).
2. Envoyer le **zip Chrome** (même extension).
3. Mêmes textes, captures et adresse de politique de confidentialité que pour Chrome.

## 6. Après publication

- Mettre les liens des fiches dans le README.
- Chaque version : relancer le § 1, envoyer les nouveaux zips (et l'archive des sources pour Firefox).
- Listes : une mise à jour est proposée chaque mois par le workflow « Listes » (voir ci-dessous).

## Mise à jour mensuelle des listes

Le workflow `.github/workflows/lists.yml` tourne le 1er de chaque mois (et à la demande, onglet Actions) : il récupère la liste DuckDuckGo, reconstruit `src/lists/trackers.json`, met à jour les scores attendus du banc de test, lance les tests et ouvre une pull request à relire.

Il faut autoriser une fois GitHub Actions à ouvrir des pull requests : Settings → Actions → General → « Allow GitHub Actions to create and approve pull requests ».
