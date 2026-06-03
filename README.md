# Cockpit / Diagnostic BC14

Application locale BC14 avec deux modes :

- mode complet pour Sam : classeur client local + diagnostic client + cockpit client local
- mode client-only : diagnostic public + cockpit client, sans cockpit Sam

## Mode complet local

```bash
npm install
npm run dev
```

Routes disponibles :

- `/cockpit` : classeur client local pour Sam
- `/diagnostic-bc14` : diagnostic client
- `/client-bc14` : cockpit personnel client BC14

## Mode client-only local

```bash
npm run dev:client
```

Routes disponibles :

- `/diagnostic-bc14` : diagnostic client
- `/client-bc14` : cockpit personnel client BC14 public

Toute autre route, y compris `/cockpit`, redirige côté navigateur vers `/diagnostic-bc14`.

## Build complet

```bash
npm run build
```

Sortie : `dist/`

## Build client-only

```bash
npm run build:client
```

Sortie : `dist-client/`

Ce build est celui à déployer publiquement pour envoyer un lien aux clients.

## Vérification

```bash
npm run lint
```

## Déploiement client-only

### Vercel

1. Créer un nouveau projet Vercel relié au dépôt.
2. Build Command : `npm run build:client`
3. Output Directory : `dist-client`
4. Déployer.
5. Envoyer aux clients l’URL publique `/diagnostic-bc14` pour le pré-RDV, puis `/client-bc14` pour leur cockpit personnel.

### Netlify

1. Créer un nouveau site Netlify relié au dépôt.
2. Build command : `npm run build:client`
3. Publish directory : `dist-client`
4. Déployer.
5. Envoyer aux clients l’URL publique `/diagnostic-bc14` pour le pré-RDV, puis `/client-bc14` pour leur cockpit personnel.

## Cockpit Client BC14

Le Cockpit Client BC14 est une vue séparée du cockpit Sam.

Flux recommandé :

1. Sam ouvre le dossier client dans `/cockpit`.
2. Sam clique sur `Générer bloc application client`.
3. Sam copie le bloc structuré `---BC14-SUIVI-CLIENT-v1---`.
4. Sam l’envoie au client après le RDV.
5. Le client ouvre `/client-bc14`.
6. Le client colle le bloc et clique sur `Mettre à jour mon cockpit`.
7. Le client suit son score, sa priorité, ses actions, ses livrables et son historique.

Les données client sont sauvegardées localement dans le navigateur du client avec la clé `bc14-premium-client-cockpit-v1`.

Le bloc de suivi client contient aussi `recommendedAgents`, avec `name`, `url` et `description`.

Le tableau de bord client affiche :

- score initial, score actuel et score cible ;
- progression vers le score cible ;
- progression d’exécution des actions ;
- priorité actuelle, pilier travaillé et décision du RDV ;
- actions avec statuts `À faire`, `En cours`, `Fait` ;
- livrables BC14 avec statuts `À faire`, `En cours`, `Validé` ;
- Agents GPT recommandés par Sam, limités à trois cartes côté client ;
- dernière synthèse et historique des RDV importés.

## Modèle Notion client premium

Un modèle Notion prêt à copier-coller est disponible ici :

- `docs/template-notion-bc14-premium.md`

Utilisation recommandée :

1. Copier le contenu du modèle dans une nouvelle page Notion partagée avec le client premium.
2. Après chaque RDV, ouvrir le dossier client dans le Cockpit Sam.
3. Cliquer sur `Générer bloc Notion client`.
4. Copier le bloc généré et le coller dans la section `Synthèses RDV` de la page Notion du client.

## Hors périmètre actuel

- Authentification
- Supabase
- Stripe
- Espace client complet
- Multi-utilisateur
