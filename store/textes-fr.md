# Textes des fiches — français

## Nom

ZeddHerald

## Résumé court (132 caractères max., Chrome ; 250 max., Firefox)

Un miroir de la confidentialité des sites que vous visitez : score explicable, calculé localement, sans blocage.

## Description

ZeddHerald vous montre ce que les sites font de votre vie privée, sans rien bloquer.

Chaque page reçoit un score sur 100. Chaque point retiré est rattaché à un domaine précis : régies publicitaires, réseaux sociaux, mesure d'audience, fingerprinting, cookies tiers. Vous voyez qui est contacté, quand, et ce que ça coûte.

CE QUE ZEDDHERALD VOUS MONTRE
• Les trackers de la page, classés : grandes régies (Google, Meta, Amazon…), régies, réseaux sociaux, mesure d'audience, marketing.
• Ce qui est chargé avant même votre premier clic.
• Si votre refus de cookies est respecté : cliquez « Refuser » dans le bandeau, ZeddHerald signale les trackers contactés malgré tout.
• Le fingerprinting réellement observé dans la page (canvas, carte graphique, audio, polices), avec le script qui le fait.
• Le pays du siège des entreprises présentes.
• Un rapport complet, à copier en Markdown ou à imprimer.

LE JOURNAL, SI VOUS VOULEZ
Désactivé par défaut. Activé, il garde par site et par jour le score et les acteurs présents : qui vous suit le plus, sur quels sites, les sites les moins respectueux. Pause, sites exclus, export JSON ou CSV. Jamais d'adresse complète, rien en navigation privée.

100 % LOCAL
Aucun compte, aucun serveur, aucune statistique d'usage. Les listes de trackers sont livrées avec l'extension : rien n'est téléchargé pendant la navigation.

UN SCORE QUI S'EXPLIQUE
Les règles du score sont publiques (page Méthodologie). Les listes viennent de la DuckDuckGo Tracker Blocklist, complétées pour les acteurs français et européens.

CE QUE ZEDDHERALD NE FAIT PAS
Il ne bloque pas : il peut cohabiter avec votre bloqueur. Il ne juge pas la légalité d'un site. Il ne voit pas la collecte faite par le serveur du site, mais il signale quand le score peut être sous-estimé.

Logiciel libre (Apache 2.0), développé par ZEDD à Grenoble.

## Confidentialité (Chrome : onglet « Pratiques de confidentialité »)

**Objectif unique**
Afficher un score de confidentialité de la page visitée, expliqué par les trackers, le fingerprinting et les cookies tiers qu'elle utilise, calculé localement.

**Justification des permissions**

- `webRequest` : voir les adresses des requêtes de la page (domaines tiers, cookies posés par des tiers) pour les comparer à la liste de trackers livrée avec l'extension. Aucune requête n'est modifiée ni bloquée.
- `webNavigation` : savoir quand une nouvelle page commence, pour remettre son analyse à zéro.
- `storage` : garder l'analyse de chaque onglet pendant la mise en veille de l'extension, les réglages et, s'il est activé, le journal local.
- Accès à tous les sites (`<all_urls>`) : l'analyse porte sur n'importe quel site visité ; les scripts de page repèrent le premier clic, le choix dans un bandeau de cookies et les techniques de fingerprinting.
- Scripts de page (content scripts) : voir ci-dessus ; ils ne lisent ni le contenu ni les saisies, et ne transmettent qu'à l'extension, dans le navigateur.

**Code distant** : non. Tout le code est dans le paquet.

**Données utilisateur collectées** : aucune. Rien n'est transmis hors du navigateur. Cocher les trois certifications (pas de vente, pas d'usage hors de l'objectif unique, pas d'usage pour le crédit).

**Politique de confidentialité** : `https://feixeth.github.io/zedd-herald/politique-confidentialite.html` (après activation de GitHub Pages).

## Firefox : note pour les examinateurs

Le code est assemblé par Vite (Vue 3). Archive des sources jointe ; reconstruction : Node.js 22.12+, `npm ci`, `npm run build:firefox`, résultat dans `dist/firefox/`. La permission `dns` sert à révéler les sous-domaines du site déguisés (CNAME) en trackers ; elle ne résout que des noms que le navigateur vient de contacter. L'extension n'envoie aucune donnée.
