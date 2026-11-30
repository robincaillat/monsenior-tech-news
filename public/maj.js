// Bouton « Mettre à jour le contenu » de l'accueil, visible seulement pour l'équipe tech connectée.
(function () {
  if (!/(?:^|;\s*)qdn_tech=1/.test(document.cookie)) return;
  var zone = document.querySelector('[data-maj]');
  if (!zone) return;
  zone.hidden = false;
  var bouton = zone.querySelector('button');
  var statut = zone.querySelector('[data-statut]');
  var libelle = bouton.textContent;

  function afficher(message, enErreur) {
    statut.hidden = false;
    statut.textContent = message;
    statut.classList.toggle('admin-erreur', !!enErreur);
  }

  bouton.addEventListener('click', function () {
    bouton.disabled = true;
    bouton.textContent = 'Mise à jour en cours…';
    afficher('Lecture du document et rédaction des nouvelles journées. Compte une à deux minutes.');
    fetch('/api/mise-a-jour', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      credentials: 'same-origin',
      body: '{}',
    })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          if (r.status === 401) throw new Error('Ta session a expiré. Reconnecte-toi depuis « Équipe tech » en bas de page.');
          if (!r.ok) throw new Error(d.erreur || 'Erreur ' + r.status + '. La fonction a peut-être dépassé son temps maximum.');
          return d;
        });
      })
      .then(function (d) { afficher(d.message); })
      .catch(function (err) { afficher(err.message, true); })
      .then(function () { bouton.disabled = false; bouton.textContent = libelle; });
  });
})();
