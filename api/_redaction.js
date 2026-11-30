// Repérage des nouvelles journées dans la section « Quoi de neuf » et rédaction par Claude.
import Anthropic from '@anthropic-ai/sdk';
import { variable, ErreurService } from './_commun.js';

// Rien d'antérieur au lancement du site n'est repris.
export const DEPUIS = '2026-11-06';

const iso = (j, m, a) => `${a}-${String(m).padStart(2, '0')}-${String(j).padStart(2, '0')}`;

// « ## 23/11/2026 – Mon Espace » ou « ## 09/11 au 12/11/2026 » : la date retenue est la date de fin.
const TITRE_DATE = /^(#{2,4})\s+(?:(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\s+au\s+)?(\d{1,2})\/(\d{1,2})\/(\d{4})\b/;

// Découpe le texte en sections par date. Deux sections à la même date (Mon Espace, Pulse) sont réunies.
export function sectionsParDate(texte) {
  const sections = new Map();
  let courante = null;
  for (const ligne of (texte ?? '').split('\n')) {
    const m = ligne.match(TITRE_DATE);
    if (m) {
      const date = iso(m[5], m[6], m[7]);
      courante = { niveau: m[1].length, date };
      sections.set(date, [...(sections.get(date) ?? []), ligne]);
      continue;
    }
    const titre = ligne.match(/^(#{1,6})\s/);
    if (titre && courante && titre[1].length <= courante.niveau) courante = null;
    if (courante) sections.get(courante.date).push(ligne);
  }
  return new Map([...sections].map(([d, l]) => [d, l.join('\n').trim()]));
}

export function nouvellesSections(texte, datesExistantes) {
  const connues = new Set(datesExistantes);
  return [...sectionsParDate(texte)]
    .filter(([date]) => date >= DEPUIS && !connues.has(date))
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([date, texte]) => ({ date, texte }));
}

// ---------- Claude ----------

const CONSIGNES = `Tu alimentes le site interne « Quoi de neuf MonSenior », qui présente jour par jour les nouveautés de deux produits : Mon Espace (espace en ligne des personnes qui envisagent de devenir accueillant familial, et des familles qui cherchent un accueil) et Pulse (outil de travail des équipes MonSenior). Les lecteurs sont des équipes non techniques : accueil, relation candidats, finance, direction.

On te donne des extraits datés de la section « Quoi de neuf » d'un document interne. Pour chaque date fournie, produis une journée, et seulement pour ces dates.

Règles :
- Les titres « JJ/MM/AAAA – Mon Espace », « – Pulse », ou les puces préfixées « Mon Espace : » / « Pulse : » donnent le produit : "mon-espace" ou "pulse".
- Pour une période (« 09/11 au 12/11/2026 »), commence chaque ce_qui_change par « Livré entre le 9 et le 12 novembre. ».
- Une puce = un changement.
- titre : 3 à 8 mots, factuel, sans point final, compréhensible par des équipes non techniques.
- ce_qui_change : le texte de la puce, reformulé au minimum en phrases complètes.
- pour_qui : qui est concerné, déduit du texte (exemples : « Les candidats accueillants familiaux. », « Les familles qui cherchent un accueil. », « Les équipes qui appellent les candidats. », « Les équipes qui préparent les contrats. »).
- pourquoi : seulement si l'extrait donne la raison ; sinon exactement « À compléter. ». N'invente jamais de raison.
- N'invente aucun fait absent de l'extrait.
- Reprends le ton et la longueur des exemples de journées déjà publiées.`;

const CHANGEMENT = {
  type: 'object',
  additionalProperties: false,
  required: ['produit', 'titre', 'ce_qui_change', 'pour_qui', 'pourquoi'],
  properties: {
    produit: { type: 'string', enum: ['mon-espace', 'pulse'] },
    titre: { type: 'string' },
    ce_qui_change: { type: 'string' },
    pour_qui: { type: 'string' },
    pourquoi: { type: 'string' },
  },
};

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['journees'],
  properties: {
    journees: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['date', 'changements'],
        properties: {
          date: { type: 'string', description: 'AAAA-MM-JJ, une des dates fournies' },
          changements: { type: 'array', items: CHANGEMENT },
        },
      },
    },
  },
};

// Renvoie la liste des journées rédigées, une par section fournie.
export async function rediger(sections, exemples) {
  const client = new Anthropic({ apiKey: variable('ANTHROPIC_API_KEY') });
  const exemplesSansVideo = exemples.map(({ video, ...j }) => j);
  const message = await client.beta.messages.stream({
    model: process.env.ANTHROPIC_MODEL || 'claude-opus-5-5',
    max_tokens: 32000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
    system: CONSIGNES,
    messages: [{
      role: 'user',
      content: `Exemples de journées déjà publiées :\n${JSON.stringify(exemplesSansVideo, null, 2)}\n\n`
        + `Extraits à transformer (dates : ${sections.map((s) => s.date).join(', ')}) :\n\n`
        + sections.map((s) => `<extrait date="${s.date}">\n${s.texte}\n</extrait>`).join('\n\n'),
    }],
  }).finalMessage();

  if (message.stop_reason === 'refusal') throw new ErreurService('Claude a refusé de rédiger ces journées. Réessaie ou ajoute-les à la main.');
  if (message.stop_reason === 'max_tokens') throw new ErreurService('La réponse de Claude a été coupée (trop de journées d\'un coup). Ajoute les plus anciennes à la main puis relance.');
  const texte = message.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  try {
    return JSON.parse(texte).journees;
  } catch {
    throw new ErreurService('La réponse de Claude n\'est pas un JSON lisible. Relance la mise à jour.');
  }
}
