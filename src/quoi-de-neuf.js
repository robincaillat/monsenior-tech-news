// Lecture de la section « Quoi de neuf » du Google Doc et fusion avec data/journees.json.
// Aucune IA : le texte du Doc est repris tel quel.
//
// Format attendu pour chaque journée (écrit par la tâche planifiée « Synthèse Lovable ») :
//   ## 08/12/2026
//   ### Pulse · Titre court
//   - Ce qui change : …
//   - Pour qui : …
//   - Pourquoi : …
// L'ancien format (« ## 07/12/2026 – Pulse » puis des puces « Pulse : … ») reste lu,
// avec un titre tiré du début de la puce.

export const DEPUIS = '2026-11-06';
export const A_COMPLETER = 'À compléter.';

const PRODUITS = { 'mon espace': 'mon-espace', pulse: 'pulse' };
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const CHAMPS = { 'ce qui change': 'ce_qui_change', 'pour qui': 'pour_qui', pourquoi: 'pourquoi' };

const iso = (j, m, a) => `${a}-${String(m).padStart(2, '0')}-${String(j).padStart(2, '0')}`;
const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const phrase = (t) => { const s = majuscule(t.trim()); return /[.!?…][»")]?$/.test(s) ? s : `${s}.`; };

// « ## 23/11/2026 – Mon Espace », « ## 09/11 au 12/11/2026 – Pulse », « ## 08/12/2026 »
const TITRE_DATE = /^(#{2,4})\s+(?:(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\s+au\s+)?(\d{1,2})\/(\d{1,2})\/(\d{4})\s*(?:[–—-]\s*(.*))?$/;
const TITRE_CHANGEMENT = /^#{3,5}\s+(Mon Espace|Pulse)\s*[·:–—-]\s*(.+)$/i;
const CHAMP = /^(Ce qui change|Pour qui|Pourquoi)\s*:\s*(.*)$/i;
const PREFIXE_PRODUIT = /^(Mon Espace|Pulse)\s*:\s*/i;

// Choisit le texte de la section : l'onglet « Quoi de neuf », sinon la partie titrée « # Quoi de neuf ».
export function sectionQuoiDeNeuf(onglets) {
  const liste = (onglets ?? []).map((o) => ({ titre: String(o?.titre ?? '').trim(), texte: String(o?.texte ?? '') }));
  const onglet = liste.find((o) => o.titre.toLowerCase() === 'quoi de neuf');
  if (onglet) return onglet.texte;
  const lignes = liste.map((o) => o.texte).join('\n').split('\n');
  const estTitre = (l) => /^#\s+Quoi de neuf\s*$/i.test(l.trim());
  const debut = lignes.findIndex(estTitre);
  if (debut === -1) return null;
  let fin = debut + 1;
  while (fin < lignes.length && !(/^#\s/.test(lignes[fin]) && !estTitre(lignes[fin]))) fin++;
  return lignes.slice(debut, fin).join('\n');
}

function periode(m) {
  if (!m[2]) return '';
  const [jd, md, jf, mf] = [Number(m[2]), Number(m[3]), Number(m[5]), Number(m[6])];
  const debut = md === mf ? `${jd}` : `${jd} ${MOIS[md - 1]}`;
  return `Livré entre le ${debut} et le ${jf} ${MOIS[mf - 1]}. `;
}

function couper(texte, max = 70) {
  if (texte.length <= max) return texte;
  const coupe = texte.slice(0, max - 10);
  return `${coupe.slice(0, coupe.lastIndexOf(' ')).replace(/[,;:\s]+$/, '')}…`;
}

// Titre d'une puce de l'ancien format : la partie avant « : » si elle est courte, sinon la première phrase.
function titreDe(texte) {
  const avant = texte.match(/^(.{3,70}?)\s:\s/);
  const brut = avant && !/[.!?]/.test(avant[1]) ? avant[1] : texte.split(/(?<=[.!?])\s+(?=[A-ZÀ-ÖØ-Þ«])/)[0];
  return majuscule(couper(brut.replace(/[.!?;]+$/, '').trim()));
}

// Renvoie { journees: [{ date, changements, structure }], avertissements: [] }.
export function lireJournees(texte) {
  const sections = [];
  let section = null;
  for (const ligne of String(texte ?? '').split('\n')) {
    const m = ligne.trim().match(TITRE_DATE);
    if (m) {
      section = { date: iso(m[5], m[6], m[7]), niveau: m[1].length, suffixe: (m[8] ?? '').trim(), periode: periode(m), lignes: [] };
      sections.push(section);
      continue;
    }
    const titre = ligne.trim().match(/^(#{1,6})\s/);
    if (titre && section && titre[1].length <= section.niveau) section = null;
    if (section) section.lignes.push(ligne);
  }

  const avertissements = [];
  const parDate = new Map();
  for (const s of sections) {
    const produitSection = PRODUITS[s.suffixe.toLowerCase()] ?? null;
    const changements = [];
    let courant = null; // changement au nouveau format en cours de lecture
    let champ = null;
    const fermer = () => {
      if (!courant) return;
      if (!courant.ce_qui_change) avertissements.push(`${s.date} : « ${courant.titre} » n'a pas de « Ce qui change », ignoré.`);
      else changements.push({
        produit: courant.produit,
        titre: courant.titre.replace(/[.\s]+$/, ''),
        ce_qui_change: s.periode + phrase(courant.ce_qui_change),
        pour_qui: courant.pour_qui ? phrase(courant.pour_qui) : A_COMPLETER,
        pourquoi: courant.pourquoi ? phrase(courant.pourquoi) : A_COMPLETER,
      });
      courant = null;
      champ = null;
    };

    for (const brute of s.lignes) {
      const ligne = brute.trim();
      if (!ligne) continue;
      const tc = ligne.match(TITRE_CHANGEMENT);
      if (tc) {
        fermer();
        courant = { produit: PRODUITS[tc[1].toLowerCase()], titre: tc[2].trim() };
        continue;
      }
      if (/^#{1,6}\s/.test(ligne)) { fermer(); continue; }
      const puce = /^[-*•]\s/.test(ligne);
      const contenu = ligne.replace(/^(?:[-*•]\s+)+/, '').trim();
      if (!contenu || /^[-*•]$/.test(contenu)) continue;

      if (courant) {
        const c = contenu.match(CHAMP);
        if (c) { champ = CHAMPS[c[1].toLowerCase()]; courant[champ] = c[2].trim(); }
        else {
          champ ??= 'ce_qui_change';
          courant[champ] = [courant[champ], contenu].filter(Boolean).join(' ');
        }
        continue;
      }
      if (!puce) continue; // texte d'introduction

      const p = contenu.match(PREFIXE_PRODUIT);
      const produit = p ? PRODUITS[p[1].toLowerCase()] : produitSection;
      const corps = p ? contenu.slice(p[0].length) : contenu;
      if (!produit) {
        avertissements.push(`${s.date} : produit introuvable pour « ${couper(corps, 50)} », ignoré.`);
        continue;
      }
      changements.push({
        produit,
        titre: titreDe(corps),
        ce_qui_change: s.periode + phrase(corps),
        pour_qui: A_COMPLETER,
        pourquoi: A_COMPLETER,
      });
    }
    fermer();

    const structure = s.lignes.some((l) => TITRE_CHANGEMENT.test(l.trim()));
    const j = parDate.get(s.date) ?? { date: s.date, changements: [], structure: false };
    j.changements.push(...changements);
    j.structure ||= structure;
    parDate.set(s.date, j);
  }
  return { journees: [...parDate.values()], avertissements };
}

// Fusionne les journées lues dans la liste du site (modifiée sur place).
// - Date absente du site : ajoutée.
// - Date déjà sur le site : ses changements sont remplacés seulement si le Doc l'écrit au nouveau format
//   (le Doc fait alors foi) ; la vidéo est toujours gardée. L'ancien format ne touche jamais une journée existante.
export function fusionner(liste, journeesDoc) {
  const ajoutees = [];
  const modifiees = [];
  for (const j of journeesDoc) {
    if (j.date < DEPUIS || !j.changements.length) continue;
    const existante = liste.find((x) => x.date === j.date);
    if (!existante) {
      const i = liste.findIndex((x) => x.date < j.date);
      liste.splice(i === -1 ? liste.length : i, 0, { date: j.date, changements: j.changements });
      ajoutees.push(j.date);
    } else if (j.structure && JSON.stringify(existante.changements) !== JSON.stringify(j.changements)) {
      existante.changements = j.changements;
      modifiees.push(j.date);
    }
  }
  return { ajoutees: ajoutees.sort(), modifiees: modifiees.sort() };
}
