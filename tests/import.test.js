// Import automatique depuis le Google Doc : lecture de la section « Quoi de neuf » (sans IA),
// fusion avec les journées du site, route /api/import avec GitHub simulé.
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = dirname(fileURLToPath(import.meta.url));
Object.assign(process.env, {
  ADMIN_PASSWORD: 'x', SESSION_SECRET: 'x',
  GITHUB_TOKEN: 'jeton', GITHUB_REPO: 'exemple/depot', IMPORT_TOKEN: 'jeton-import',
});

const { sectionQuoiDeNeuf, lireJournees, fusionner } = await import('../src/quoi-de-neuf.js');
const importer = await import('../api/import.js');

const TEXTE = await readFile(join(ici, 'fixtures', 'quoi-de-neuf.txt'), 'utf8');
const FIXTURE = await readFile(join(ici, 'fixtures', 'journees.json'), 'utf8');
const ONGLETS = [
  { titre: 'Référence produit', texte: '# Référence produit\n## 01/12/2026\n- Pulse : ne doit pas être lu.' },
  { titre: 'Quoi de neuf', texte: TEXTE },
  { titre: 'Annexe technique', texte: '# Annexe\n## 09/12/2026 – Pulse\n- Pulse : ne doit pas être lu.' },
];
const lu = lireJournees(TEXTE);
const jour = (date) => lu.journees.find((j) => j.date === date);

const fetchOriginal = globalThis.fetch;
let ecritures;
let contenu;
beforeEach(() => {
  ecritures = [];
  contenu = FIXTURE;
  globalThis.fetch = async (url, options = {}) => {
    assert.match(String(url), /^https:\/\/api\.github\.com\/repos\/exemple\/depot\/contents\/data\/journees\.json/);
    if ((options.method ?? 'GET') === 'GET') return Response.json({ sha: 'abc', content: Buffer.from(contenu).toString('base64') });
    const corps = JSON.parse(options.body);
    ecritures.push({ ...corps, donnees: JSON.parse(Buffer.from(corps.content, 'base64').toString('utf8')) });
    return Response.json({});
  };
});
after(() => { globalThis.fetch = fetchOriginal; });

const envoyer = (corps, jeton = 'jeton-import') => importer.POST(new Request('https://site.test/api/import', {
  method: 'POST',
  headers: { 'content-type': 'application/json', ...(jeton ? { authorization: `Bearer ${jeton}` } : {}) },
  body: JSON.stringify(corps),
}));

test("seul l'onglet « Quoi de neuf » est lu ; à défaut, la partie titrée « # Quoi de neuf »", () => {
  assert.equal(sectionQuoiDeNeuf(ONGLETS), TEXTE);
  const sansOnglet = sectionQuoiDeNeuf([{ titre: 'Onglet 1', texte: `# Intro\n${TEXTE}\n# Annexe technique\n## 09/12/2026 – Pulse\n- Pulse : non.` }]);
  assert.equal(lireJournees(sansOnglet).journees.some((j) => j.date === '2026-12-09'), false);
  assert.equal(sectionQuoiDeNeuf([{ titre: 'Autre', texte: '# Autre' }]), null);
});

test('le nouveau format donne titre, ce qui change, pour qui et pourquoi tels quels', () => {
  const j = jour('2026-12-08');
  assert.equal(j.structure, true);
  assert.deepEqual(j.changements, [
    { produit: 'pulse', titre: 'Export des contrats en CSV', ce_qui_change: "La liste des contrats s'exporte en CSV depuis le bouton « Exporter ».", pour_qui: 'Les équipes qui préparent les contrats.', pourquoi: 'À compléter.' },
    { produit: 'mon-espace', titre: 'Le CV peut être remplacé', ce_qui_change: "Sur la carte CV, un bouton « Remplacer » permet d'envoyer une nouvelle version. Le fichier précédent est supprimé.", pour_qui: 'Les candidats accueillants familiaux.', pourquoi: 'Les candidats envoyaient souvent un CV obsolète.' },
  ]);
  assert.ok(lu.avertissements.some((a) => /Titre sans contenu/.test(a)));
});

test("l'ancien format reste lu : produit, titre tiré du texte, période, puces vides ou imbriquées", () => {
  const sept = jour('2026-12-07');
  assert.equal(sept.structure, false);
  assert.deepEqual(sept.changements.map((c) => c.produit), ['pulse', 'pulse']);
  assert.equal(sept.changements[0].titre, "Dans la fiche d'un accueillant, l'onglet « Dossier » est…");
  for (const c of sept.changements) {
    assert.ok(c.titre.length <= 70, c.titre);
    assert.match(c.ce_qui_change, /^[A-Z]/);
    assert.equal(c.pour_qui, 'À compléter.');
  }
  const trente = jour('2026-11-30');
  assert.deepEqual(trente.changements.map((c) => c.produit), ['mon-espace', 'mon-espace', 'pulse']);
  assert.match(trente.changements[1].ce_qui_change, /^Le bouton « Une question \? »/);
  assert.equal(trente.changements[0].titre, "Le dossier s'enchaîne désormais question après question");
  assert.equal(trente.changements[1].titre, 'Le bouton « Une question ? » ouvre un tiroir avec la photo…');
  assert.ok(lu.avertissements.some((a) => /2026-11-30 : produit introuvable/.test(a)));
  assert.deepEqual(jour('2026-11-27').changements.map((c) => c.produit), ['mon-espace', 'pulse']);
  assert.equal(jour('2026-11-12').changements[0].ce_qui_change, 'Livré entre le 9 et le 12 novembre. Filtre par propriétaire dans la file d\'appel (Tous, Moi, Non attribué, un collègue).');
  assert.equal(lu.journees.some((j) => j.date < '2026-11-06'), false);
});

test("fusion : ajoute les dates absentes, met à jour celles au nouveau format en gardant la vidéo, ne touche jamais l'ancien format", () => {
  const liste = [
    { date: '2026-12-08', changements: [{ produit: 'pulse', titre: 'Ancien', ce_qui_change: 'x.', pour_qui: 'y.', pourquoi: 'z.' }], video: { url: 'v', legende: 'l', duree: '1:00' } },
    { date: '2026-11-30', changements: [{ produit: 'pulse', titre: 'Corrigé à la main', ce_qui_change: 'x.', pour_qui: 'y.', pourquoi: 'z.' }] },
    { date: '2026-11-20', changements: [] },
  ];
  const r = fusionner(liste, lu.journees);
  assert.deepEqual(r.modifiees, ['2026-12-08']);
  assert.deepEqual(r.ajoutees, ['2026-11-06', '2026-11-12', '2026-11-27', '2026-12-07']);
  assert.deepEqual(liste.map((j) => j.date), ['2026-12-08', '2026-12-07', '2026-11-30', '2026-11-27', '2026-11-20', '2026-11-12', '2026-11-06']);
  assert.equal(liste[0].video.url, 'v');
  assert.equal(liste[0].changements[0].titre, 'Export des contrats en CSV');
  assert.equal(liste[2].changements[0].titre, 'Corrigé à la main');
  assert.deepEqual(fusionner(liste, lu.journees), { ajoutees: [], modifiees: [] });
});

test('la route refuse un jeton absent ou faux', async () => {
  assert.equal((await envoyer({ onglets: ONGLETS }, null)).status, 401);
  assert.equal((await envoyer({ onglets: ONGLETS }, 'faux')).status, 401);
  assert.equal(ecritures.length, 0);
});

test('la route publie les nouvelles journées en un commit, puis ne fait rien au second envoi', async () => {
  const r = await envoyer({ onglets: ONGLETS });
  assert.equal(r.status, 200, await r.clone().text());
  const d = await r.json();
  assert.deepEqual(d.ajoutees, ['2026-11-06', '2026-11-12', '2026-11-27', '2026-11-30', '2026-12-07', '2026-12-08']);
  assert.equal(ecritures.length, 1);
  assert.match(ecritures[0].message, /^Quoi de neuf : ajout du 06\/11, 12\/11, 27\/11, 30\/11, 07\/12, 08\/12 depuis le Google Doc$/);
  const avant = JSON.parse(FIXTURE).journees;
  for (const j of avant) assert.deepEqual(ecritures[0].donnees.journees.find((x) => x.date === j.date), j);

  contenu = JSON.stringify(ecritures[0].donnees);
  const encore = await (await envoyer({ onglets: ONGLETS })).json();
  assert.deepEqual([encore.ajoutees, encore.modifiees], [[], []]);
  assert.equal(ecritures.length, 1);
});

test('un Doc sans section « Quoi de neuf » ou une requête mal formée sont refusés', async () => {
  assert.equal((await envoyer({ onglets: [{ titre: 'X', texte: '# X' }] })).status, 422);
  assert.equal((await envoyer({ texte: 'x' })).status, 400);
  assert.equal(ecritures.length, 0);
});
