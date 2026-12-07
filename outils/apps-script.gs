// Script Google qui envoie le Google Doc « Historique développement » au site « Quoi de neuf MonSenior ».
// Installation : voir README, section « Mise à jour automatique depuis le Google Doc ».
//
// 1. Remplir les trois valeurs ci-dessous.
// 2. Lancer une fois la fonction « installer » (elle demande les autorisations Google).
// Ensuite, toutes les 10 minutes, le script regarde si le Doc a changé et, si oui, l'envoie au site.
// « publierMaintenant » force un envoi tout de suite.

const SITE = 'https://ADRESSE-DU-SITE.vercel.app'; // adresse du site, sans / final
const JETON = 'COLLER-ICI-IMPORT_TOKEN';            // même valeur que IMPORT_TOKEN dans Vercel
const DOC_ID = '1nhhVCjvE-s0FH2v-xY6jgEVOM9zrXueJl2jkhrnOS4A';

function installer() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('synchroniser').timeBased().everyMinutes(10).create();
  publierMaintenant();
}

// Appelée toutes les 10 minutes : n'envoie rien si le Doc n'a pas bougé depuis le dernier envoi réussi.
function synchroniser() {
  const modifie = DriveApp.getFileById(DOC_ID).getLastUpdated().getTime();
  const proprietes = PropertiesService.getScriptProperties();
  if (String(modifie) === proprietes.getProperty('dernierEnvoi')) return;
  if (envoyer()) proprietes.setProperty('dernierEnvoi', String(modifie));
}

function publierMaintenant() {
  PropertiesService.getScriptProperties().deleteProperty('dernierEnvoi');
  synchroniser();
}

function envoyer() {
  const doc = DocumentApp.openById(DOC_ID);
  const onglets = aplatir(doc.getTabs()).map((onglet) => ({
    titre: onglet.getTitle(),
    texte: enTexte(onglet.asDocumentTab().getBody()),
  }));
  const r = UrlFetchApp.fetch(`${SITE}/api/import`, {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: `Bearer ${JETON}` },
    payload: JSON.stringify({ onglets }),
    muteHttpExceptions: true,
  });
  console.log(`Site : ${r.getResponseCode()} ${r.getContentText()}`);
  return r.getResponseCode() === 200;
}

function aplatir(onglets) {
  return onglets.reduce((tous, o) => tous.concat([o], aplatir(o.getChildTabs())), []);
}

// Corps du document en texte : titres en « # », puces en « - ».
function enTexte(corps) {
  const T = DocumentApp.ParagraphHeading;
  const titres = { [T.TITLE]: '# ', [T.HEADING1]: '# ', [T.HEADING2]: '## ', [T.HEADING3]: '### ', [T.HEADING4]: '#### ' };
  const lignes = [];
  for (let i = 0; i < corps.getNumChildren(); i++) {
    const el = corps.getChild(i);
    const type = el.getType();
    if (type === DocumentApp.ElementType.LIST_ITEM) {
      const item = el.asListItem();
      lignes.push(`${'  '.repeat(item.getNestingLevel())}- ${item.getText()}`);
    } else if (type === DocumentApp.ElementType.PARAGRAPH) {
      const p = el.asParagraph();
      lignes.push((titres[p.getHeading()] || '') + p.getText());
    }
  }
  return lignes.join('\n');
}
