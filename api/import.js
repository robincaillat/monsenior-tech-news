// POST : reçoit le contenu du Google Doc (envoyé par le script Google, voir outils/apps-script.gs),
// en tire les journées et les publie par un commit GitHub. Protégé par le jeton IMPORT_TOKEN.
import { createHash, timingSafeEqual } from 'node:crypto';
import { route, reponse, erreur, lireJson, variable } from './_commun.js';
import { lireDonnees, ecrireDonnees } from './_github.js';
import { sectionQuoiDeNeuf, lireJournees, fusionner } from '../src/quoi-de-neuf.js';
import { validerJournees, DonneesInvalides } from '../src/donnees.js';

const dateCourte = (date) => date.split('-').reverse().slice(0, 2).join('/');
const empreinte = (t) => createHash('sha256').update(String(t)).digest();

function jetonValide(requete) {
  const recu = (requete.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  return timingSafeEqual(empreinte(recu), empreinte(variable('IMPORT_TOKEN')));
}

function message(ajoutees, modifiees) {
  const parties = [];
  if (ajoutees.length) parties.push(`ajout du ${ajoutees.map(dateCourte).join(', ')}`);
  if (modifiees.length) parties.push(`mise à jour du ${modifiees.map(dateCourte).join(', ')}`);
  return `Quoi de neuf : ${parties.join(', ')} depuis le Google Doc`;
}

export const POST = route(async (requete) => {
  if (!jetonValide(requete)) return erreur('Jeton invalide.', 401);
  const corps = await lireJson(requete);
  if (!Array.isArray(corps?.onglets)) return erreur('Requête invalide : il faut une liste « onglets ».');

  const texte = sectionQuoiDeNeuf(corps.onglets);
  if (!texte) return erreur('Le document ne contient pas de section « Quoi de neuf ».', 422);
  const { journees, avertissements } = lireJournees(texte);

  // Deux essais : si le fichier change entre la lecture et l'écriture, on recommence sur la nouvelle version.
  for (let essai = 0; essai < 2; essai++) {
    const { sha, donnees } = await lireDonnees();
    const liste = Array.isArray(donnees) ? donnees : donnees.journees;
    const { ajoutees, modifiees } = fusionner(liste, journees);
    if (!ajoutees.length && !modifiees.length) return reponse({ ajoutees, modifiees, avertissements });
    try {
      validerJournees(donnees);
    } catch (e) {
      if (e instanceof DonneesInvalides) return erreur(`Le Doc donne une journée incomplète : ${e.message}`, 422);
      throw e;
    }
    if (await ecrireDonnees(donnees, sha, message(ajoutees, modifiees))) {
      return reponse({ ajoutees, modifiees, avertissements });
    }
  }
  return erreur('Le fichier a changé pendant l\'import. Le prochain envoi réessaiera.', 409);
}, { connexion: false });
