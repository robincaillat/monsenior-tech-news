# Quoi de neuf · MonSenior

Le Product Blog interne : ce qui change dans Mon Espace et Pulse, jour par jour, plus un Dashboard qui croise PR GitHub et tickets Jira.

Le site lit le Google Sheet de suivi à chaque visite (via opensheet) : onglets `prs`, `tickets` et `journee` (le résumé de chaque journée, affiché sur l'accueil). Rien à publier à la main, aucun backend.

La spec complète est dans [`docs/SPEC.md`](docs/SPEC.md) et les maquettes dans [`docs/designs/`](docs/designs/).

## Développer

```bash
npm install
npm run dev        # serveur local
npm test           # tests unitaires de la couche données
npm run build      # vérifie les types puis génère dist/
```

## Où est quoi

| Dossier | Rôle |
| --- | --- |
| `src/data/` | Couche données : chargement des JSON, parsing des descriptions, rapprochement PR ↔ tickets, journées, lignes du Dashboard. Toute la logique des sections 4.4 à 4.8 de la spec, avec ses tests. |
| `src/data/config.ts` | URL des sources et table des produits (ordre, couleurs, produit technique ou non). Un nouveau produit s'ajoute ici. |
| `src/pages/` | Les cinq écrans : grille, journée, PR, ticket, Dashboard. |
| `src/components/` | Barre du haut, états de chargement / erreur / 404, badges et rendu Markdown. |
| `tests/fixtures/` | Jeu de données de test, tiré des maquettes. |

## Adresses

| Route | Écran |
| --- | --- |
| `/` | Grille des journées |
| `/jours/2026-12-10` | Journée |
| `/prs/monsenior-pulse/38` | PR |
| `/tickets/PULSE-232` | Ticket |
| `/dashboard?type=ticket&produit=none&q=connexion` | Dashboard filtré |
| `/admin` | Connexion admin par code (page non listée dans la navigation) |

## Hébergement

Vercel, preset Vite. `vercel.json` renvoie toutes les adresses vers `index.html` pour que les liens directs fonctionnent.

Avant la mise en ligne : décider de la protection d'accès (question Q2 de la spec). Le site et les JSON opensheet sont publics tant que rien n'est fait.

## Annonce produit tech

1. Sur `/admin`, saisir le code. La fonction Vercel `api/annonce.ts` le vérifie et le navigateur le garde (localStorage).
2. Une fois connecté, le bouton « Envoyer l'annonce » apparaît dans la barre du haut. Après confirmation, la fonction revérifie le code puis POST sur `https://n8n.monsenior.fr/webhook/annonce-produit-tech` avec `{ "source": "les-nouveautes-tech", "declenche_le": "<ISO>" }`.

L'adresse du webhook ne passe jamais par le navigateur. Si le code change sur Vercel, la session tombe au clic suivant.

Variables d'environnement Vercel :

| Variable | Rôle |
| --- | --- |
| `ANNONCE_CODE` | Le code. Sans elle, la fonction refuse tout. |
| `ANNONCE_WEBHOOK_URL` | Facultative, remplace l'adresse du webhook. |

## Mesure

`src/analytics.ts` envoie `day_open` dans `window.dataLayer` si GTM ou GA4 est installé. Sinon, rien ne part.
