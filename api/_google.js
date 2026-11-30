// Lecture du Google Doc « Historique développement Pulse & Mon Espace » avec un compte de service.
// Le document doit être partagé en lecture avec l'adresse du compte de service.
import { createSign } from 'node:crypto';
import { variable, ErreurService, ConfigManquante } from './_commun.js';

export const DOC_ID_DEFAUT = '1nhhVCjvE-s0FH2v-xY6jgEVOM9zrXueJl2jkhrnOS4A';

function compte() {
  let c;
  try {
    c = JSON.parse(variable('GOOGLE_SERVICE_ACCOUNT'));
  } catch (e) {
    if (e instanceof ConfigManquante) throw e;
    throw new ErreurService('GOOGLE_SERVICE_ACCOUNT n\'est pas un JSON valide : colle le fichier de clé du compte de service en entier.');
  }
  if (!c.client_email || !c.private_key) {
    throw new ErreurService('GOOGLE_SERVICE_ACCOUNT doit contenir client_email et private_key (fichier de clé JSON du compte de service).');
  }
  return c;
}

async function jeton(c) {
  const maintenant = Math.floor(Date.now() / 1000);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const corps = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: c.client_email,
    scope: 'https://www.googleapis.com/auth/documents.readonly',
    aud: 'https://oauth2.googleapis.com/token',
    iat: maintenant,
    exp: maintenant + 600,
  })}`;
  const signature = createSign('RSA-SHA256').update(corps).sign(c.private_key, 'base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${corps}.${signature}` }),
  });
  if (!r.ok) {
    const detail = await r.json().then((d) => d.error_description || d.error).catch(() => '');
    throw new ErreurService(`Google a refusé le compte de service (${r.status}) : clé révoquée ou invalide.${detail ? ` Détail : ${detail}` : ''}`);
  }
  return (await r.json()).access_token;
}

export async function lireDocument(id = process.env.GOOGLE_DOC_ID || DOC_ID_DEFAUT) {
  const c = compte();
  const r = await fetch(`https://docs.googleapis.com/v1/documents/${encodeURIComponent(id)}?includeTabsContent=true`, {
    headers: { authorization: `Bearer ${await jeton(c)}` },
  });
  if (!r.ok) {
    const detail = await r.json().then((d) => d.error?.message).catch(() => '');
    const causes = {
      403: `le document n'est pas partagé avec ${c.client_email}, ou l'API Google Docs n'est pas activée dans le projet Google Cloud`,
      404: `document introuvable : vérifie GOOGLE_DOC_ID et qu'il est partagé avec ${c.client_email}`,
    };
    throw new ErreurService(`Google a refusé la lecture du document (${r.status}) : ${causes[r.status] ?? 'erreur inattendue'}.${detail ? ` Détail : ${detail}` : ''}`);
  }
  return r.json();
}

// ---------- Conversion du document en texte Markdown ----------

const TITRES = { TITLE: '# ', HEADING_1: '# ', HEADING_2: '## ', HEADING_3: '### ', HEADING_4: '#### ' };

function contenuEnMarkdown(contenu = []) {
  const lignes = [];
  for (const el of contenu) {
    if (el.paragraph) {
      const p = el.paragraph;
      const texte = (p.elements ?? []).map((e) => e.textRun?.content ?? '').join('').replace(/\n+$/, '');
      if (!texte.trim()) { lignes.push(''); continue; }
      const prefixe = p.bullet
        ? `${'  '.repeat(p.bullet.nestingLevel ?? 0)}- `
        : (TITRES[p.paragraphStyle?.namedStyleType] ?? '');
      lignes.push(prefixe + texte);
    } else if (el.table) {
      for (const rangee of el.table.tableRows ?? []) {
        lignes.push((rangee.tableCells ?? []).map((cell) => contenuEnMarkdown(cell.content).trim()).join(' | '));
      }
    }
  }
  return lignes.join('\n');
}

function aplatirOnglets(onglets = []) {
  return onglets.flatMap((o) => [o, ...aplatirOnglets(o.childTabs)]);
}

// Renvoie { quoiDeNeuf, derniereMaj } : le texte de la section « Quoi de neuf »
// (onglet du même nom, ou à défaut la partie titrée « Quoi de neuf ») et l'horodatage du document.
export function extraireQuoiDeNeuf(doc) {
  const onglets = aplatirOnglets(doc.tabs).map((o) => ({
    titre: (o.tabProperties?.title ?? '').trim(),
    md: contenuEnMarkdown(o.documentTab?.body?.content),
  }));
  if (!onglets.length) onglets.push({ titre: '', md: contenuEnMarkdown(doc.body?.content) });
  const tout = onglets.map((o) => o.md).join('\n');
  const derniereMaj = tout.match(/Dernière mise à jour\s*:\s*(\d{2}\/\d{2}\/\d{4}(?: \d{1,2}:\d{2})?)/)?.[1] ?? null;

  const onglet = onglets.find((o) => o.titre.toLowerCase() === 'quoi de neuf');
  if (onglet) return { quoiDeNeuf: onglet.md, derniereMaj };

  const lignes = tout.split('\n');
  const debut = lignes.findIndex((l) => /^#\s+Quoi de neuf\s*$/i.test(l.trim()));
  if (debut === -1) return { quoiDeNeuf: null, derniereMaj };
  let fin = debut + 1;
  while (fin < lignes.length && !(/^#\s/.test(lignes[fin]) && !/^#\s+Quoi de neuf\s*$/i.test(lignes[fin].trim()))) fin++;
  return { quoiDeNeuf: lignes.slice(debut, fin).join('\n'), derniereMaj };
}
