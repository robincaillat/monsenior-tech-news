# Spec : « Quoi de neuf », le Product Blog interne MonSenior

> Spec destinée à Claude Code. Les maquettes de référence sont dans `designs/`, un fichier par écran : ce sont des exports du canvas Claude Design « Product Blog MonSenior ».
> Une règle passe avant toutes les autres : **aucun texte n'est inventé**. Tout ce qui s'affiche vient des deux JSON source ou du libellé fixe de l'interface.

---

## 1. Problème

Les équipes non tech de MonSenior (OPS AF, OPS BNF, RH…) ne voient pas ce qui change dans Mon Espace et Pulse.
L'information existe : PR GitHub, tickets Jira et un Google Sheet de suivi mis à jour chaque matin. Mais elle est éparpillée et écrite dans un vocabulaire tech.
Conséquence : les équipes découvrent les changements en les subissant, et Robin doit relayer les nouveautés à la main.

## 2. Objectifs

1. Une personne non tech comprend en moins d'une minute ce qui a changé un jour donné.
2. Le site se met à jour sans intervention : il lit le Sheet à chaque visite.
3. Chaque nouveauté mène, en 2 clics maximum, à sa source (PR GitHub ou ticket Jira).
4. L'équipe tech et produit dispose d'une vue Dashboard filtrable qui croise PR et tickets.

## 3. Hors périmètre (v1)

| Hors périmètre | Pourquoi |
| --- | --- |
| Rédaction ou résumé par IA | On affiche strictement le contenu des sources |
| Écriture dans le Sheet, Jira ou GitHub | Le site est en lecture seule |
| Notifications (Slack, email) | C'est une autre initiative (annonce du lundi) |
| Comptes utilisateurs, favoris, commentaires | Pas nécessaire pour lire des nouveautés |
| Vidéos de démo par nouveauté | Elles ne sont pas dans les sources aujourd'hui |

---

## 4. Données

### 4.1 Sources (JSON publics via opensheet)

| Nom | URL |
| --- | --- |
| PR | `https://opensheet.elk.sh/1fmnn82ky-Ym2eag8u_wb4OkVXqjR7gUfkKWZXULpx5c/prs` |
| Tickets | `https://opensheet.elk.sh/1fmnn82ky-Ym2eag8u_wb4OkVXqjR7gUfkKWZXULpx5c/tickets` |
| Résumés par journée | `https://opensheet.elk.sh/1fmnn82ky-Ym2eag8u_wb4OkVXqjR7gUfkKWZXULpx5c/journee` |

Les deux renvoient un tableau d'objets dont toutes les valeurs sont des **chaînes**. Une cellule vide vaut `""`.

### 4.2 Schéma `prs`

| Champ | Exemple | Notes |
| --- | --- | --- |
| `repo` | `monsenior-mon-espace` | Valeurs vues : `hub`, `monsenior-mon-espace`, `monsenior-pulse` |
| `produit` | `Mon Espace` | `Hub` · `Mon Espace` · `Pulse` |
| `numero` | `38` | Unique **par repo** seulement : `monsenior-pulse#38` et `monsenior-mon-espace#38` existent tous les deux |
| `titre` | `Mise en production de Mon Espace : …` | Pour le Hub, souvent en style commit anglais (`fix(auth): …`) |
| `url` | `https://github.com/groupe-monsenior/…/pull/38` | |
| `date_merge` | `2026-12-10 23:24` | Heure locale Europe/Paris, sans fuseau |
| `description` | Markdown | Voir le parsing en 4.5 |
| `tickets` | `PULSE-232, PULSE-233, PULSE-235` | Séparateur `, ` ; peut être vide |
| `nb_commits` | `5` | |

**Identifiant d'une PR** : `${repo}#${numero}`.

### 4.3 Schéma `tickets`

| Champ | Exemple | Notes |
| --- | --- | --- |
| `cle` | `PULSE-232` | Identifiant unique, utilisé dans l'URL |
| `type` | `Story` | `Story` · `Bug` |
| `titre` | `Dossier : Enrichir la page…` | |
| `statut` | `Production` | `Production` · `Terminé` |
| `date_production` | `2026-12-11 10:28` | Heure locale Europe/Paris |
| `pole` | `OPS – AF, OPS – BNF` | Liste séparée par `, ` ; peut être vide |
| `epic_cle` / `epic_titre` | `PULSE-205` / `Mon Espace – Parcours…` | Peuvent être vides |
| `produit` | `Mon Espace` | Vide pour environ la moitié des tickets : afficher `—`, filtre « Non renseigné » |
| `prs` | `monsenior-mon-espace#34, monsenior-mon-espace#32` | Format `repo#numero`, séparé par `, ` |
| `url` | `https://monsenior.atlassian.net/browse/PULSE-232` | |

### 4.3 bis Schéma `journee`

Une ligne par journée : `date` (`AAAA-MM-JJ`), `prs`, `tickets` et `resume`.

- Le `resume` est un objet JSON : une liste de points par produit, par exemple `{"Mon Espace": ["Nouvelle page de connexion", "Profil modifiable"], "Pulse": ["Fiche AF enrichie"]}`.
- Les produits s'affichent dans l'ordre de la config ; les points vides sont ignorés.
- Ancien format encore lu : un texte « Mon Espace : … Pulse : … », un point par produit. Un JSON cassé s'affiche comme texte brut.
- Le résumé remplace les topics sur la page d'accueil et ouvre la vue Journée (6.2) :
  - bannière : un point par ligne, produit en petit au-dessus, max 6 points répartis entre produits ;
  - carte : le nom du produit puis ses points en liste à puces ;
  - vue Journée : une colonne par produit, badge puis liste à puces.
- Une date avec un résumé apparaît sur l'accueil même sans PR (journée de tickets seuls).
- Sans résumé pour une date, l'accueil garde le rendu des sections 4.8 et 6.1.
- Si l'onglet ne répond pas, le site s'affiche sans les résumés.
- Les colonnes `prs` et `tickets` ne sont pas lues : la vue Journée reste calculée depuis les onglets `prs` et `tickets`.

### 4.4 Rapprochement PR ↔ tickets (fait par le code)

Un lien existe entre une PR et un ticket si **l'une des deux conditions** est vraie :
- `ticket.prs` contient `${repo}#${numero}` ;
- `pr.tickets` contient `ticket.cle`.

On prend l'union des deux et on dédoublonne. Une référence vers une PR ou un ticket absent des données est ignorée silencieusement.

### 4.5 Parsing de `pr.description`

Convertir chaque ligne `- …` en un **item**. Trois cas :

| Forme de la ligne | Résultat |
| --- | --- |
| `- **PULSE-232 · Dossier AF** : texte` | `{ key: "PULSE-232", topic: "Dossier AF", text }` |
| `- **Aperçu des contrats** : texte` | `{ key: null, topic: "Aperçu des contrats", text }` |
| `- [PULSE-230 : Prochaines étapes…](url)` ou `- [PULSE-220](url) : édition du profil.` | `{ key: "PULSE-230", topic: "Prochaines étapes…", text: null }`. La 2ᵉ forme donne le topic `Édition du profil`, avec la première lettre en majuscule et sans le point final |

Une description sans puce (paragraphe libre) donne `items = []`, et le texte brut est gardé pour la page PR.

**Item technique** : un item dont `text` contient au moins un code inline (`` `…` ``). Il est masqué dans la vue Journée et dans la Grille, mais reste visible sur la page PR.

### 4.6 Titre d'affichage d'une PR (vue Journée uniquement)

À partir de `pr.titre`, retirer un préfixe `^PULSE-\d+(, PULSE-\d+)* : ` et un suffixe ` \(PULSE-\d+(, PULSE-\d+)*\)$`.
Par exemple, `PULSE-223 : Nouvelle page de connexion` s'affiche `Nouvelle page de connexion`.
Partout ailleurs, on affiche le titre brut.

### 4.7 Rattacher une PR ou un ticket à une journée

- **Une PR** appartient à la journée de `date_merge`.
- **Un ticket** apparaît dans « Tickets passés en production » de la journée de `date_production`.
- Ces deux dates peuvent différer. Exemple : PULSE-232 est passé en production le 11/12, alors que sa PR a été mergée le 10/12. C'est voulu, voir la question ouverte Q1.

### 4.8 Statut d'une journée

| Statut | Condition | Rendu dans la grille |
| --- | --- | --- |
| `full` | Au moins 1 PR non Hub ce jour-là | Carte blanche avec ses titres |
| `tech` | Seulement des PR Hub | Carte discrète : les tickets passés en production ce jour-là, sinon « Changements techniques uniquement » |
| `empty` | Aucune PR | **Absente de la grille** |

---

## 5. Architecture

- **Stack par défaut** (à confirmer, Q4) : Vite + React 18 + TypeScript + Tailwind v4, déployé sur Vercel. C'est la même stack que les projets Lovable de MonSenior.
- **Chargement** : les deux JSON sont récupérés côté client au chargement, en parallèle, puis gardés en cache en mémoire le temps de la session. Aucun backend.
- **Couche données** : un module `data/` qui expose `getDays()`, `getDay(date)`, `getPR(repo, num)`, `getTicket(cle)` et `getDashboardRows(filters)`. Toute la logique des sections 4.4 à 4.8 vit là et a ses tests unitaires.
- **Routes** :

| Route | Écran | Maquette |
| --- | --- | --- |
| `/` | Grille des journées | `designs/Main.dc.html` |
| `/jours/:date` (`2026-12-10`) | Journée | `designs/Jour.dc.html` |
| `/prs/:repo/:numero` | PR | `designs/PR.dc.html` |
| `/tickets/:cle` | Ticket | `designs/Ticket.dc.html` |
| `/dashboard` | Dashboard | `designs/Dashboard.dc.html` |

Barre du haut, sur tous les écrans : « MonSenior | Quoi de neuf » à gauche, deux onglets à droite (**Journées** · **Dashboard**). L'onglet actif est souligné de 2 px navy. Journée, PR et Ticket rattachent l'onglet « Journées » ; on atteint ces pages depuis le Dashboard aussi.

---

## 6. Écrans et exigences

### 6.1 Grille des journées `/` — P0

- Titre h1 : **« Les nouveautés tech »**.
- **Bannière** en haut, pour la journée la plus récente qui a un résumé (4.3 bis) ou au moins une PR non Hub.
  - Fond navy, coins de 16 px, carte entière cliquable vers `/jours/:date`.
  - À gauche : le libellé « Dernière journée », la date en grand (`Jeudi 10 décembre`, 56 px Montserrat) et un bouton blanc « Lire la journée ».
  - À droite : la liste des topics non techniques de la journée, max 6. Chaque ligne affiche le produit en petit puis le topic.
- Section **« Les jours précédents »** : une seule grille, du plus récent au plus ancien, sans découpage par semaine.
  - `grid-template-columns: repeat(auto-fill, minmax(240px, 1fr))`.
  - Carte `full` : jour de la semaine, date courte (`9 déc.`), pastilles produit (Mon Espace framboise, Pulse indigo), jusqu'à 4 topics et le lien « Lire la journée ».
  - Les topics d'une carte sont ceux des PR non Hub du jour, dans l'ordre des PR. Si une PR n'a aucun item non technique, prendre son titre d'affichage (4.6).
  - Carte `tech` : fond blanc à 55 %, contour 1 px, lien « Voir le détail ».
    - S'il y a des tickets passés en production ce jour-là : le libellé « Tickets passés en production » puis jusqu'à 4 titres de tickets, et « et N autres » au-delà.
    - Sinon : texte « Changements techniques uniquement ».
- **Critères d'acceptation**
  - [ ] Given des données dont la dernière PR non Hub date du 10/12, when j'ouvre `/`, then la bannière affiche le 10/12 et la grille commence au jour `full` ou `tech` précédent.
  - [ ] Un jour sans aucune PR n'apparaît nulle part.
  - [ ] Aucune chaîne affichée n'est absente des JSON, hors libellés d'interface.

### 6.2 Journée `/jours/:date` — P0

- Un lien retour « ← Toutes les journées », le h1 avec la date longue, puis la ligne « N PR mergées · M tickets passés en production ».
- Si la journée a un résumé (4.3 bis) : une carte « En résumé » sous l'en-tête, une colonne par produit avec son badge et ses points en liste. Une journée sans PR ni ticket mais avec un résumé affiche seulement ce résumé.
- Une section par produit, dans l'ordre **Mon Espace → Pulse → Hub**. Une section vide est masquée.
- **Mon Espace et Pulse** : une carte par PR, de la plus récente à la plus ancienne.
  - En tête : `PR #38 · 23:24`, puis le titre d'affichage, lien vers la page PR.
  - Les items non techniques en liste à puces, avec `topic` en gras suivi de ` : text`. Un item sans `text` affiche seulement son topic.
  - Les tickets liés en pastilles (`PULSE-232`, au moins 36 px de haut), chacune lien vers `/tickets/:cle`. Un lien « Voir la PR » à droite.
- **Hub** : intitulé « Hub · côté technique », puis une liste compacte où chaque ligne (`#108 · 11:32` + titre brut) est un lien vers la page PR.
- **Tickets passés en production** : une liste (clé + titre), chaque ligne lien vers `/tickets/:cle`.
- **Critères d'acceptation**
  - [ ] Given la PR `monsenior-pulse#38`, when j'ouvre le 10/12, then l'item « Représentant légal » (qui contient `` `representant_legal` ``) est masqué, et il est visible sur `/prs/monsenior-pulse/38`.
  - [ ] Une date sans PR ni ticket affiche l'état vide « Pas de nouveauté ce jour-là » et un lien vers la grille.
  - [ ] Une date mal formée ou absente des données affiche la page 404.

### 6.3 PR `/prs/:repo/:numero` — P0

- Fil d'Ariane : Journées / {date longue} / PR {produit} #{numero}.
- En tête : `PR #38`, un badge produit et un badge repo, le h1 avec le **titre brut**, la ligne « Mergée le 10/12/2026 à 23:24 · 5 commits ». Pas de bouton vers GitHub.
- Bloc « Description » : le Markdown rendu en entier (puces, gras, code inline, liens). Aucun HTML brut : utiliser un renderer sûr.
- Encart « Tickets liés · N » : la clé, le statut coloré et le titre ; chaque ligne mène à `/tickets/:cle`.
- [ ] Une PR inconnue affiche la page 404.

### 6.4 Ticket `/tickets/:cle` — P0

- Fil d'Ariane : Dashboard / {cle}.
- En tête : la clé, les badges type, statut et produit, le h1 avec le titre. Pas de bouton vers Jira.
- Grille de métadonnées : Date de production, Pôle, Epic (`PULSE-205 · titre`, sur toute la largeur).
- Bloc « PR liée » (un bloc par PR liée) : un lien vers la page PR interne, la date de merge et le nombre de commits, le titre brut de la PR, puis l'encart **« Description de la PR pour ce ticket »**.
  - Cet encart affiche l'item de la description dont `key === ticket.cle`. S'il n'y en a pas, il est masqué.
- Encart « Dans la même PR » : les autres tickets liés à la ou aux mêmes PR.
- Encart « Même epic · N tickets » : les 3 plus récents et un lien « Voir dans le Dashboard » (ouvre le Dashboard filtré sur l'epic, P1).
- [ ] Un ticket sans PR liée masque le bloc « PR liée ». Un ticket sans epic masque l'encart epic.

### 6.5 Dashboard `/dashboard` — P0

- **4 KPI** calculés sur toutes les données :
  - PR mergées, avec sous-ligne « Hub n · Mon Espace n · Pulse n » ;
  - Tickets, avec sous-ligne « n stories · n bugs » ;
  - Tickets en Production ;
  - Tickets Terminé.
- **Filtres** (pastilles `aria-pressed`, au moins 40 px de haut) :
  - Type : Tout · PR · Tickets ;
  - Produit : Tous · Mon Espace · Pulse · Hub · Non renseigné.
- **Recherche** : un champ qui filtre sur la clé, le numéro (`#38`) et le titre, sans tenir compte de la casse ni des accents.
- **Tableau** unique, PR et tickets mélangés, trié par date décroissante (`date_merge` ou `date_production`).
  - Colonnes : Type · Référence (lien) · Titre · Produit · Statut (`Mergée` / `Production` / `Terminé`) · Liens · Date.
  - Colonne « Liens » : pour un ticket, `#38` (ou `#34, #32`) ; pour une PR, `3 tickets`.
  - Une ligne de pied sous le tableau : « N lignes affichées sur Total ».
- Les filtres et la recherche sont reflétés dans l'URL (`?type=pr&produit=Pulse&q=contrat`) pour pouvoir partager une vue (P1).
- [ ] Given le filtre Type = Tickets et Produit = Non renseigné, then seuls les tickets dont `produit` est vide s'affichent.
- [ ] Le tableau défile horizontalement sous 960 px sans casser la mise en page.

### 6.6 États transverses — P0

- **Chargement** : un squelette sur chaque écran, jamais d'écran blanc.
- **Erreur de chargement** des JSON : le message « Impossible de charger les données. » et un bouton « Réessayer ».
- **404** : une page simple avec un lien vers la grille.

### 6.7 Nice-to-have (P1)

- Filtre par epic et par pôle dans le Dashboard.
- Pagination ou affichage progressif du tableau au-delà de 50 lignes.
- Un sélecteur de période sur la grille (« Charger les jours plus anciens »).

### 6.8 Plus tard (P2) — architecture à ne pas fermer

- Une vidéo de démo par PR : prévoir un champ optionnel `video_url` côté données.
- Une vue « Semaine » qui résume plusieurs journées.
- D'autres repos ou produits : les couleurs et l'ordre des produits viennent d'une table de config, pas de code en dur.

---

## 7. Design system

Référence visuelle : le DS **MonSenior Pulse**. On garde ses couleurs et ses composants, mais **pas** sa typographie.

### 7.1 Typographie
- **Montserrat** (700, 800) pour **tous les titres** (`h1`–`h3`) et la grande date de la bannière. Interlettrage -0.02em.
- **Inter** (400–800) pour **tout le reste** : texte, libellés, tableaux, boutons, chiffres.
- **Jamais** de Playfair Display ni d'italique décorative.
- `-webkit-font-smoothing: antialiased` sur le body ; `font-variant-numeric: tabular-nums` sur les dates, heures, compteurs et références ; `text-wrap: balance` sur les titres et `pretty` sur les paragraphes.

### 7.2 Couleurs (thème clair)

| Rôle | Valeur |
| --- | --- |
| Fond de page | `hsl(43 18% 96%)` (jamais blanc pur) |
| Carte | `hsl(0 0% 100%)` |
| Texte | `hsl(208 38% 13%)` |
| Texte secondaire | `hsl(208 16% 42%)` |
| Bordure / séparateur | `hsl(225 16% 86%)` / `hsl(225 16% 91%)` |
| Primaire (navy) | `hsl(225 47% 23%)` |
| Lien / accent | `hsl(217 64% 47%)`, survol `hsl(217 64% 35%)` |
| Produit Mon Espace | `hsl(338 60% 41%)` sur `hsl(345 76% 95%)` |
| Produit Pulse | `hsl(217 64% 35%)` sur `hsl(220 71% 95%)`, pastille `hsl(217 64% 47%)` |
| Produit Hub | `hsl(215 25% 30%)` sur `hsl(215 20% 92%)` |
| Statut Production | `hsl(168 74% 21%)` sur `hsl(160 38% 93%)` |
| Statut Terminé | `hsl(208 16% 32%)` sur `hsl(43 18% 93%)` |
| Statut Mergée | comme Pulse (indigo clair) |

### 7.3 Formes et finitions
- Rayons : 6 px (badges carrés), 8 px (boutons, champs), 12 px (cartes), 16 px (bannière), 999 px (pastilles).
- Ombre de carte : `0 1px 3px hsl(208 38% 13% / .08), 0 1px 2px hsl(208 38% 13% / .04)`. Au survol d'une carte cliquable, `0 2px 4px …/.08, 0 8px 24px …/.08`.
- **Zones cliquables d'au moins 44 px** (liens texte compris : `inline-flex` + `min-height: 44px`).
- Focus visible : `outline: 2px solid hsl(217 64% 47%); outline-offset: 2px`.
- Mouvement : uniquement des transitions de 150 ms `ease-out` sur des propriétés précises (`box-shadow`, `background-color`, `transform`). Jamais `transition: all`. Pastilles de filtre : `:active { transform: scale(.96) }`. Respecter `prefers-reduced-motion`.
- Icônes : Lucide, trait de 2 px, `currentColor`. Pas d'emoji.
- Textes de l'interface en français, au vouvoiement, avec majuscule seulement en début de phrase. Une valeur vide s'affiche `—`.
- Responsive : toutes les vues fonctionnent à 375 px de large (la grille passe en 1 colonne, la bannière se replie en colonne).

---

## 8. Indicateurs de succès

| Indicateur | Cible (hypothèse à valider) | Mesure |
| --- | --- | --- |
| Visiteurs uniques par semaine hors équipe tech | 15 à 30 jours après le lancement : au moins 10 | Vercel Analytics ou GA4 |
| Part des visites qui ouvrent une journée | Au moins 50 % | Événement `day_open` |
| Intervention manuelle pour publier une nouveauté | 0 | Constat |
| Écart entre le Sheet et le site | Moins de 5 min | Cache côté client seulement |

---

## 9. Questions ouvertes

| # | Question | Qui | Bloquant ? |
| --- | --- | --- | --- |
| Q1 | La journée d'une nouveauté suit-elle la date de merge de la PR (choix par défaut) ou la date de mise en production du ticket ? | Robin | Non (le choix par défaut est appliqué) |
| Q2 | **Accès** : l'URL Vercel et les JSON opensheet sont publics, alors que le contenu est interne. Faut-il une protection (mot de passe Vercel, SSO Google Workspace) ? | Robin + DSI | **Oui avant la mise en ligne** |
| Q3 | Les titres de PR Hub en anglais style commit restent-ils visibles tels quels dans la vue Journée ? | Robin | Non |
| Q4 | Faut-il confirmer la stack (Vite/React/Tailwind) et l'hébergement Vercel, ou héberger ailleurs ? | Robin | Non |
| Q5 | Faut-il dépendre d'opensheet (service tiers, sans garantie de disponibilité) ou lire l'API Google Sheets avec une clé ? | Engineering | Non pour la v1 |

---

## 10. Découpage proposé

1. **Couche données et tests** (sections 4.4 à 4.8, parsing des descriptions, jeux de test avec les vraies données).
2. Mise en page commune, routes, états de chargement, d'erreur et 404.
3. Grille et Journée.
4. Pages PR et Ticket.
5. Dashboard, avec filtres et recherche.
6. Finitions (section 7.3), test à 375 px, déploiement derrière la protection décidée en Q2.
