# Cockpit / Diagnostic BC14

Application locale BC14 avec deux modes :

- mode complet pour Sam : classeur client local + diagnostic client
- mode client-only : diagnostic public à envoyer avant RDV

## Mode complet local

```bash
npm install
npm run dev
```

Routes disponibles :

- `/cockpit` : classeur client local pour Sam
- `/diagnostic-bc14` : diagnostic client

## Mode client-only local

```bash
npm run dev:client
```

Routes disponibles :

- `/diagnostic-bc14` : diagnostic client public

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
5. Envoyer aux clients l’URL publique `/diagnostic-bc14`.

### Netlify

1. Créer un nouveau site Netlify relié au dépôt.
2. Build command : `npm run build:client`
3. Publish directory : `dist-client`
4. Déployer.
5. Envoyer aux clients l’URL publique `/diagnostic-bc14`.

## Hors périmètre actuel

- Authentification
- Supabase
- Stripe
- Espace client complet
- Multi-utilisateur
