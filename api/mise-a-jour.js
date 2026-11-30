// POST : reprend les nouvelles journées du Google Doc « Quoi de neuf », les fait rédiger par Claude
// et les publie par un commit sur GitHub. Réservé à l'équipe tech connectée.
import { route, reponse, erreur, lireJson } from './_commun.js';
import { lireDonnees, ecrireDonnees } from './_github.js';
import { lireDocument, extraireQuoiDeNeuf } from './_google.js';
import { nouvellesSections, rediger } from './_redaction.js';
import { validerJournees, DonneesInvalides } from '../src/donnees.js';

// Remplaçables dans les tests.
export const outils = { lireDocument, rediger };

const dateCourte = (date) => date.split('-').reverse().slice(0, 2).join('/');

export const POST = route(async (requete) => {
  if (!(await lireJson(requete))) return erreur('Requête invalide.');

  const { quoiDeNeuf, derniereMaj } = extraireQuoiDeNeuf(await outils.lireDocument());
  if (!quoiDeNeuf) return erreur('Le document ne contient pas de section « Quoi de neuf ».', 422);
  const source = derniereMaj ? `Document mis à jour le ${derniereMaj}.` : '';

  const { sha, donnees } = await lireDonnees();
  const liste = Array.isArray(donnees) ? donnees : donnees.journees;
  const sections = nouvellesSections(quoiDeNeuf, liste.map((j) => j.date));
  if (!sections.length) {
    return reponse({ ajoutees: [], message: `Rien de nouveau : le site a déjà toutes les journées du document. ${source}`.trim() });
  }

  const attendues = new Set(sections.map((s) => s.date));
  const redigees = (await outils.rediger(sections, liste.slice(0, 2)))
    .filter((j) => attendues.has(j.date) && j.changements?.length)
    .map(({ date, changements }) => ({ date, changements }));
  if (!redigees.length) return erreur('Claude n\'a rédigé aucune journée. Relance la mise à jour.', 502);

  // Les journées existantes ne sont jamais modifiées : on insère chaque nouvelle à sa place.
  for (const j of redigees) {
    const i = liste.findIndex((x) => x.date < j.date);
    liste.splice(i === -1 ? liste.length : i, 0, j);
  }
  try {
    validerJournees(donnees);
  } catch (e) {
    if (e instanceof DonneesInvalides) return erreur(`Le texte rédigé est incomplet : ${e.message} Relance la mise à jour.`, 502);
    throw e;
  }

  const dates = redigees.map((j) => j.date).sort();
  const ok = await ecrireDonnees(donnees, sha, `Quoi de neuf : ajout du ${dates.map(dateCourte).join(', ')} depuis l'espace Équipe tech`);
  if (!ok) return erreur('Le fichier a changé entre-temps. Réessaie.', 409);
  const manquantes = [...attendues].filter((d) => !dates.includes(d));
  return reponse({
    ajoutees: dates,
    message: `Ajouté : ${dates.map(dateCourte).join(', ')}. Le site se met à jour dans environ une minute.`
      + (manquantes.length ? ` Non rédigé : ${manquantes.map(dateCourte).join(', ')}, relance pour réessayer.` : '')
      + (source ? ` ${source}` : ''),
  });
});
