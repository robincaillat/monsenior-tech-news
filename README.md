# Quoi de neuf MonSenior

Les nouveautés de Mon Espace et de Pulse, jour par jour. Site statique, sans base de données ni framework.

## Publier une journée

1. Ouvrir `data/journees.json`.
2. Ajouter une entrée dans la liste `journees` :

```json
{
  "date": "2026-11-24",
  "changements": [
    {
      "produit": "pulse",
      "titre": "Titre court du changement",
      "ce_qui_change": "Ce que l'équipe verra de différent.",
      "pour_qui": "Qui est concerné.",
      "pourquoi": "Pourquoi on l'a fait, en une phrase."
    }
  ],
  "video": {
    "url": "https://…/demo.mp4",
    "legende": "Démo : …",
    "duree": "1:20"
  }
}
```

3. Commiter sur `main`. Vercel reconstruit et publie tout seul.

Règles :

- `produit` vaut `mon-espace` ou `pulse`.
- `video` est facultatif. Sans vidéo, aucun bloc vidéo n'apparaît.
- L'ordre des entrées dans le fichier n'a pas d'importance : le site trie du plus récent au plus ancien.
- Si une entrée est invalide (date manquante, produit inconnu, texte vide…), la construction échoue et le message dit quelle entrée et quel champ corriger. Le site en ligne reste alors sur la version précédente.

Le lien « Une question ? » du pied de page se règle dans `data/site.json` (`"contact": "mailto:…"` ou une URL Slack).

## Mise à jour automatique depuis le Google Doc

Le site se remplit tout seul à partir de l'onglet « Quoi de neuf » du Google Doc « [Claude] Historique développement Pulse & Mon Espace ».

1. La tâche planifiée « Synthèse Lovable » (8 h 14 et 14 h 14) écrit les nouvelles journées dans le Doc, au format ci-dessous.
2. Un script Google (`outils/apps-script.gs`) regarde le Doc toutes les 10 minutes. S'il a changé, il l'envoie à `/api/import`.
3. Le site lit l'onglet sans IA, ajoute les dates qui manquent, valide, puis commite `data/journees.json`. Vercel republie en une minute environ.

Format d'une journée dans le Doc (titres Google Docs de niveau 2 et 3) :

```
## 08/12/2026
### Pulse · Export des contrats en CSV
- Ce qui change : la liste des contrats s'exporte en CSV.
- Pour qui : Les équipes qui préparent les contrats.
- Pourquoi : À compléter.
```

Règles d'import :

- Une date absente du site est ajoutée.
- Une date déjà sur le site et écrite dans ce format est remplacée par le texte du Doc, vidéo gardée. Pour corriger un titre ou compléter un « Pourquoi », on corrige le Doc.
- Les journées écrites dans l'ancien format (« ## 07/12/2026 – Pulse » puis des puces « Pulse : … ») ne sont jamais modifiées une fois publiées. Si elles manquent, elles sont ajoutées avec un titre tiré du début de la puce et « À compléter. » pour « Pour qui » et « Pourquoi ».
- Rien d'antérieur au 06/11/2026.

### Installation (une seule fois, 5 minutes)

1. Dans Vercel (Settings → Environment Variables), créer `IMPORT_TOKEN` avec une longue chaîne aléatoire, par exemple `openssl rand -hex 32`, puis redéployer.
2. Ouvrir [script.google.com](https://script.google.com) avec un compte qui peut lire le Doc, puis « Nouveau projet ».
3. Coller le contenu de `outils/apps-script.gs`. Remplir `SITE` (adresse du site, sans `/` final) et `JETON` (la valeur de `IMPORT_TOKEN`).
4. Choisir la fonction `installer` puis « Exécuter », et accepter les autorisations Google.

`installer` envoie le Doc une première fois et programme la vérification toutes les 10 minutes. Le résultat de chaque envoi se lit dans « Exécutions ». Pour forcer un envoi, exécuter `publierMaintenant`.

## Ajouter une vidéo (espace Équipe tech)

Le lien « Équipe tech » en pied de page mène à `/admin`, qui sert uniquement à se connecter (mot de passe partagé, session de 7 jours) puis ramène à la page d'origine. Une fois connecté, chaque page jour affiche sous la date un encadré « Équipe tech » avec « Ajouter une vidéo », ou « Remplacer la vidéo » et « Retirer la vidéo ». Le formulaire s'ouvre dans une fenêtre : vidéo, légende. La vidéo part directement sur Cloudinary et la durée est calculée toute seule. Le site enregistre ensuite la journée dans `data/journees.json` par un commit sur GitHub, et Vercel republie en une minute environ.

Variables d'environnement à régler dans Vercel (Settings → Environment Variables) :

| Variable | Valeur |
| --- | --- |
| `ADMIN_PASSWORD` | Mot de passe partagé de l'équipe tech. Le changer déconnecte tout le monde. |
| `SESSION_SECRET` | Longue chaîne aléatoire, par exemple `openssl rand -hex 32`. |
| `CLOUDINARY_CLOUD_NAME` | Nom du compte Cloudinary (tableau de bord Cloudinary). |
| `CLOUDINARY_API_KEY` | Clé API Cloudinary. |
| `CLOUDINARY_API_SECRET` | Secret API Cloudinary. Il ne quitte jamais le serveur. |
| `GITHUB_TOKEN` | Jeton GitHub « fine-grained » limité à ce dépôt, permission Contents en lecture et écriture. |
| `GITHUB_REPO` | `robincaillat/monsenior-tech-news` |
| `GITHUB_BRANCH` | Facultatif, `main` par défaut. |
| `IMPORT_TOKEN` | Jeton partagé avec le script Google pour la mise à jour automatique (voir plus haut). |

Pour tester l'espace en local : `npx vercel dev` (les routes `/api` ne tournent pas avec un simple serveur de fichiers).

## Développer

```bash
npm install
npm run build   # génère dist/
npm test        # construit le site d'exemple et le vérifie dans Chromium
```

Pour les tests sur une nouvelle machine : `npx playwright install chromium`.

## Organisation

| Fichier | Rôle |
| --- | --- |
| `src/donnees.js` | Lit et valide `journees.json` |
| `src/journees.js` | Tri, jour précédent / suivant, regroupement par produit, dates en français |
| `src/rendu.js` | Gabarits HTML : accueil, page jour, 404 |
| `src/quoi-de-neuf.js` | Lit l'onglet « Quoi de neuf » du Google Doc et le fusionne avec les journées |
| `src/build.js` | Écrit `dist/index.html` et `dist/jour/AAAA-MM-JJ.html` |
| `public/` | CSS, logo, script du filtre et de l'espace Équipe tech, copiés tels quels |
| `api/` | Fonctions Vercel : connexion, signature Cloudinary, ajout et retrait de vidéo, import depuis le Google Doc |
| `outils/apps-script.gs` | Script Google qui envoie le Doc au site toutes les 10 minutes s'il a changé |
| `tests/` | Tests de bout en bout sur un jeu de données d'exemple |

Adresses : `/` pour l'accueil, `/?produit=pulse` pour une vue filtrée, `/jour/2026-11-20` pour une journée.

## Hébergement Vercel

`vercel.json` règle tout : commande `npm run build`, dossier `dist`, adresses sans `.html`. Aucun framework à choisir à l'import.
