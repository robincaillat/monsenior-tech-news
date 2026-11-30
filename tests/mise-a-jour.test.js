// Bouton « Mettre à jour le contenu » : lecture du Google Doc, repérage des nouvelles dates,
// rédaction (simulée) et écriture dans le dépôt (simulée).
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createVerify } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = dirname(fileURLToPath(import.meta.url));
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
Object.assign(process.env, {
  ADMIN_PASSWORD: 'bon-mot-de-passe',
  SESSION_SECRET: 'secret-de-test',
  GITHUB_TOKEN: 'jeton',
  GITHUB_REPO: 'exemple/depot',
  ANTHROPIC_API_KEY: 'cle-test',
  GOOGLE_SERVICE_ACCOUNT: JSON.stringify({
    client_email: 'robot@projet.iam.gserviceaccount.com',
    private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
  }),
});

const session = await import('../api/session.js');
const maj = await import('../api/mise-a-jour.js');
const { lireDocument, extraireQuoiDeNeuf } = await import('../api/_google.js');
const { sectionsParDate, nouvellesSections } = await import('../api/_redaction.js');

const FIXTURE = await readFile(join(ici, 'fixtures', 'journees.json'), 'utf8');
const fetchOriginal = globalThis.fetch;
const outilsOriginaux = { ...maj.outils };
let ecritures;

// Document Google tel que le renvoie l'API Docs (onglets, titres, puces).
const para = (texte, style = 'NORMAL_TEXT', puce = false) => ({
  paragraph: {
    elements: [{ textRun: { content: `${texte}\n` } }],
    paragraphStyle: { namedStyleType: style },
    ...(puce ? { bullet: { listId: 'l' } } : {}),
  },
});
const onglet = (titre, contenu) => ({ tabProperties: { title: titre }, documentTab: { body: { content: contenu } } });
const DOC = {
  tabs: [
    onglet('Référence produit', [para('Dernière mise à jour : 25/11/2026 08:15 (heure de Paris)')]),
    onglet('Quoi de neuf', [
      para('Quoi de neuf', 'HEADING_1'),
      para('25/11/2026 – Pulse', 'HEADING_2'),
      para('Nouveau filtre par département dans la file d\'appel.', 'NORMAL_TEXT', true),
      para('20/11/2026', 'HEADING_2'),
      para('Mon Espace : déjà publié.', 'NORMAL_TEXT', true),
      para('22/11/2026 – Mon Espace', 'HEADING_2'),
      para('Le CV peut être remplacé.', 'NORMAL_TEXT', true),
      para('22/11/2026 – Pulse', 'HEADING_2'),
      para('Export CSV des contrats.', 'NORMAL_TEXT', true),
      para('09/11 au 12/11/2026 – Pulse', 'HEADING_2'),
      para('Ancien, mais absent du site.', 'NORMAL_TEXT', true),
      para('01/11/2026 – Pulse', 'HEADING_2'),
      para('Trop ancien.', 'NORMAL_TEXT', true),
    ]),
    onglet('Annexe technique', [para('03/12/2026 – Pas une journée', 'HEADING_2')]),
  ],
};

const changement = (produit, titre) => ({ produit, titre, ce_qui_change: `${titre}.`, pour_qui: 'Les équipes.', pourquoi: 'À compléter.' });

beforeEach(() => {
  ecritures = [];
  maj.outils.lireDocument = async () => DOC;
  maj.outils.rediger = async (sections) => sections.map((s) => ({
    date: s.date,
    video: { url: 'x', legende: 'ne doit pas passer', duree: '1:00' },
    changements: [changement(s.texte.includes('Pulse') ? 'pulse' : 'mon-espace', `Titre ${s.date}`)],
  }));
  globalThis.fetch = async (url, options = {}) => {
    assert.match(String(url), /^https:\/\/api\.github\.com\/repos\/exemple\/depot\/contents\/data\/journees\.json/);
    if ((options.method ?? 'GET') === 'GET') return Response.json({ sha: 'abc', content: Buffer.from(FIXTURE).toString('base64') });
    const corps = JSON.parse(options.body);
    ecritures.push({ ...corps, donnees: JSON.parse(Buffer.from(corps.content, 'base64').toString('utf8')) });
    return Response.json({});
  };
});
after(() => { globalThis.fetch = fetchOriginal; Object.assign(maj.outils, outilsOriginaux); });

async function cookie() {
  const r = await session.POST(new Request('https://site.test/api', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ motDePasse: 'bon-mot-de-passe' }),
  }));
  return r.headers.get('set-cookie').split(';')[0];
}

const lancer = async (c) => maj.POST(new Request('https://site.test/api/mise-a-jour', {
  method: 'POST', headers: { 'content-type': 'application/json', ...(c ? { cookie: c } : {}) }, body: '{}',
}));

test("le texte « Quoi de neuf » est lu dans son onglet, avec l'horodatage du document", () => {
  const { quoiDeNeuf, derniereMaj } = extraireQuoiDeNeuf(DOC);
  assert.equal(derniereMaj, '25/11/2026 08:15');
  assert.match(quoiDeNeuf, /^# Quoi de neuf\n## 25\/11\/2026 – Pulse\n- Nouveau filtre/);
  assert.doesNotMatch(quoiDeNeuf, /Annexe|03\/12/);
});

test('sans onglet, la section est prise entre « # Quoi de neuf » et le titre suivant', () => {
  const { quoiDeNeuf } = extraireQuoiDeNeuf({ body: { content: [
    para('Intro', 'HEADING_1'), para('Quoi de neuf', 'HEADING_1'), para('25/11/2026', 'HEADING_2'),
    para('Un changement.', 'NORMAL_TEXT', true), para('Annexe technique', 'HEADING_1'), para('26/11/2026', 'HEADING_2'),
  ] } });
  assert.deepEqual([...sectionsParDate(quoiDeNeuf).keys()], ['2026-11-25']);
});

test('les sections du même jour sont réunies, une période prend sa date de fin', () => {
  const s = sectionsParDate(extraireQuoiDeNeuf(DOC).quoiDeNeuf);
  assert.match(s.get('2026-11-22'), /Le CV.*\n.*Pulse\n- Export CSV/s);
  assert.match(s.get('2026-11-12'), /^## 09\/11 au 12\/11\/2026/);
  const nouvelles = nouvellesSections(extraireQuoiDeNeuf(DOC).quoiDeNeuf, ['2026-11-20']);
  assert.deepEqual(nouvelles.map((x) => x.date), ['2026-11-25', '2026-11-22', '2026-11-12']);
});

test('le bouton exige une session', async () => {
  assert.equal((await lancer()).status, 401);
  assert.equal(ecritures.length, 0);
});

test('seules les dates absentes du site sont ajoutées, à leur place, sans vidéo ni retouche des autres', async () => {
  let recues;
  const rediger = maj.outils.rediger;
  maj.outils.rediger = async (sections, exemples) => { recues = { sections, exemples }; return rediger(sections); };
  const r = await lancer(await cookie());
  assert.equal(r.status, 200, await r.clone().text());
  const d = await r.json();
  assert.deepEqual(d.ajoutees, ['2026-11-12', '2026-11-22', '2026-11-25']);
  assert.match(d.message, /Ajouté : 12\/11, 22\/11, 25\/11\..*25\/11\/2026 08:15/);
  assert.deepEqual(recues.sections.map((s) => s.date), ['2026-11-25', '2026-11-22', '2026-11-12']);
  assert.equal(recues.exemples.length, 2);

  assert.equal(ecritures.length, 1);
  const { donnees, message, sha } = ecritures[0];
  assert.equal(sha, 'abc');
  assert.equal(message, "Quoi de neuf : ajout du 12/11, 22/11, 25/11 depuis l'espace Équipe tech");
  const avant = JSON.parse(FIXTURE).journees;
  assert.equal(donnees.journees.length, avant.length + 3);
  assert.deepEqual(donnees.journees.map((j) => j.date).filter((x) => avant.some((a) => a.date === x)), avant.map((j) => j.date));
  for (const j of avant) assert.deepEqual(donnees.journees.find((x) => x.date === j.date), j);
  for (const date of d.ajoutees) assert.equal('video' in donnees.journees.find((x) => x.date === date), false);
});

test('rien de nouveau : aucun appel à Claude, aucun commit', async () => {
  maj.outils.lireDocument = async () => ({ tabs: [onglet('Quoi de neuf', [para('20/11/2026', 'HEADING_2'), para('Déjà là.', 'NORMAL_TEXT', true)])] });
  maj.outils.rediger = async () => { throw new Error('ne doit pas être appelé'); };
  const r = await lancer(await cookie());
  assert.equal(r.status, 200);
  assert.deepEqual((await r.json()).ajoutees, []);
  assert.equal(ecritures.length, 0);
});

test('un texte rédigé invalide ne part pas dans le dépôt', async () => {
  maj.outils.rediger = async (sections) => sections.map((s) => ({ date: s.date, changements: [{ ...changement('pulse', 'X'), pour_qui: ' ' }] }));
  const r = await lancer(await cookie());
  assert.equal(r.status, 502);
  assert.match((await r.json()).erreur, /pour_qui/);
  assert.equal(ecritures.length, 0);
});

test('la lecture Google signe un jeton avec la clé du compte de service et dit quoi corriger en cas de refus', async () => {
  let assertion;
  globalThis.fetch = async (url, options = {}) => {
    if (String(url) === 'https://oauth2.googleapis.com/token') {
      assertion = new URLSearchParams(options.body).get('assertion');
      return Response.json({ access_token: 'jeton-google' });
    }
    assert.match(String(url), /^https:\/\/docs\.googleapis\.com\/v1\/documents\/1nhhV.*includeTabsContent=true$/);
    assert.equal(options.headers.authorization, 'Bearer jeton-google');
    return Response.json(DOC);
  };
  assert.deepEqual(await lireDocument(), DOC);
  const [entete, charge, signature] = assertion.split('.');
  assert.ok(createVerify('RSA-SHA256').update(`${entete}.${charge}`).verify(publicKey, signature, 'base64url'));
  assert.equal(JSON.parse(Buffer.from(charge, 'base64url')).scope, 'https://www.googleapis.com/auth/documents.readonly');

  globalThis.fetch = async (url) => (String(url).includes('oauth2')
    ? Response.json({ access_token: 't' })
    : Response.json({ error: { message: 'The caller does not have permission' } }, { status: 403 }));
  await assert.rejects(lireDocument(), /\(403\).*partagé avec robot@projet\.iam\.gserviceaccount\.com.*does not have permission/);
});
