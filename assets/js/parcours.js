/* Parcours « Décrire mon besoin » : composant partagé par tout le site.
 *
 * Trois usages, un seul code :
 *  - intégré dans une page : <div class="pb-card" data-parcours></div>
 *  - en fenêtre, sur toutes les pages : tout lien vers /besoin, #contact ou #besoin-xx
 *    l'ouvre sur place (sans JavaScript, le lien mène à la page /besoin) ;
 *  - page autonome /besoin, qui l'intègre en plein écran.
 *
 * Étape 1 : le besoin. Étape 2 : l'entreprise (annuaire public recherche-entreprises, qui
 * autorise les appels depuis le navigateur), le prénom, le téléphone et l'e-mail. L'OPCO est
 * déduit de la convention collective (IDCC). La demande part par Formspree vers
 * contact@cresceo.fr, déjà enrichie.
 */
(function () {
  'use strict';

  var FORMSPREE = 'https://formspree.io/f/mkopnwgr';
  var API = 'https://recherche-entreprises.api.gouv.fr/search?per_page=6&q=';

  var DOM = [
    {id: 'secu', l: 'Sécurité et prévention', i: '<path d="M4 15a8 8 0 0 1 16 0"/><path d="M3 15h18v3H3z"/><path d="M12 7v4"/>'},
    {id: 'lean', l: 'Lean et productivité chantier', i: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>'},
    {id: 'ia', l: 'IA appliquée au BTP', i: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/><path d="M10 12h4"/>'},
    {id: 'mgt', l: 'Management et encadrement', i: '<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M2.5 19a5.5 5.5 0 0 1 11 0M13.5 19a4 4 0 0 1 8 0"/>'},
    {id: 'data', l: 'Bureautique et données', i: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 9h18M9 9v11M15 9v11"/>'},
    {id: 'autre', l: 'Autre besoin', i: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'}
  ];
  /* Convention collective (IDCC) vers OPCO. Une activité BTP sans convention connue oriente
     vers Constructys, signalé comme « à confirmer ». */
  var OPCO = {'1486': 'Atlas', '0787': 'Atlas', '2120': 'Atlas', '1672': 'Atlas',
    '1596': 'Constructys', '1597': 'Constructys', '2609': 'Constructys', '2420': 'Constructys',
    '1702': 'Constructys', '2614': 'Constructys', '3212': 'Constructys',
    '3248': 'OPCO 2i', '0016': 'OPCO Mobilités', '1979': 'Akto', '2098': 'Akto',
    '2216': 'Opcommerce', '0573': 'Opcommerce', '2264': 'OPCO Santé'};
  var TR = {'00': '0 salarié', '01': '1 à 2 salariés', '02': '3 à 5 salariés', '03': '6 à 9 salariés',
    '11': '10 à 19 salariés', '12': '20 à 49 salariés', '21': '50 à 99 salariés', '22': '100 à 199 salariés',
    '31': '200 à 249 salariés', '32': '250 à 499 salariés', '41': '500 à 999 salariés',
    '42': '1 000 à 1 999 salariés', '51': '2 000 à 4 999 salariés', '52': '5 000 à 9 999 salariés',
    '53': '10 000 salariés et plus'};
  var PETIT = ['00', '01', '02', '03', '11', '12'];
  var NB = ['1 personne', '2 à 5', '6 à 12', 'Plus de 12'];
  var MAIL = /^[^@ ]+@[^@ ]+[.][^@ ]+$/;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c];
    });
  }
  function titre(s) {
    return String(s || '').toLowerCase().replace(/(^|[ -])(.)/g, function (m, a, b) { return a + b.toUpperCase(); });
  }
  function icone(d) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d.i + '</svg>';
  }
  function opcoDe(e) {
    var ids = e.i || [];
    for (var k = 0; k < ids.length; k++) {
      if (OPCO[ids[k]]) return {nom: OPCO[ids[k]], src: "d'après votre convention collective (IDCC " + ids[k] + ')'};
    }
    if (/^4[123]\./.test(e.naf || '')) return {nom: 'Constructys', src: "déduit de votre activité BTP, à confirmer à l'appel"};
    return {nom: null, src: ''};
  }
  function seuil(t) {
    if (PETIT.indexOf(t) >= 0) return 'Moins de 50 salariés : votre plan de formation est en général finançable par votre OPCO, dans la limite de ses barèmes. Nous vous donnons votre reste à charge avant de signer.';
    if (TR[t]) return "50 salariés et plus : l'OPCO finance en général peu le plan de formation à ce niveau. Nous regardons avec vous les dispositifs mobilisables.";
    return "Effectif non renseigné : nous le vérifierons à l'appel.";
  }
  function plus2ouvres(d) {
    var x = new Date(d), n = 0;
    while (n < 2) { x.setDate(x.getDate() + 1); var w = x.getDay(); if (w && w < 6) n++; }
    return x;
  }
  function jour(d) { return d.toLocaleDateString('fr-FR', {weekday: 'long', day: 'numeric', month: 'long'}); }
  function besoinValide(id) { return DOM.some(function (d) { return d.id === id; }) ? id : null; }

  var compteur = 0;
  function gabarit(n) {
    var p = 'pb' + n + '-';
    return '' +
      '<div class="pb-view pb-v1">' +
        '<span class="pb-step">Étape 1 sur 2</span>' +
        '<h3 class="pb-h">Quel est votre besoin ?</h3>' +
        '<p class="pb-sub">Nous vous orientons vers le bon expert.</p>' +
        '<div class="pb-opts"></div>' +
        '<div class="pb-autrebox" hidden>' +
          '<label for="' + p + 'autre">Décrivez votre besoin en une phrase</label>' +
          '<textarea id="' + p + 'autre" class="pb-autre" placeholder="Ex. former nos chefs d’équipe à l’accueil des intérimaires"></textarea>' +
          '<div class="pb-err pb-eautre"></div>' +
          '<button class="pb-btn pb-autreok" type="button">Continuer</button>' +
        '</div>' +
      '</div>' +
      '<form class="pb-view pb-v2" novalidate hidden>' +
        '<button class="pb-back" type="button">&larr; Retour</button>' +
        '<span class="pb-step">Étape 2 sur 2</span>' +
        '<h3 class="pb-h">Vos coordonnées</h3>' +
        '<p class="pb-sub">Nous vérifions votre financement avant de vous rappeler.</p>' +
        '<p class="pb-picked">Besoin : <b class="pb-pickedtxt"></b></p>' +
        '<label for="' + p + 'ent">Votre entreprise</label>' +
        '<div class="pb-field">' +
          '<input type="text" id="' + p + 'ent" class="pb-ent" autocomplete="organization" placeholder="Nom ou SIREN" role="combobox" aria-expanded="false" aria-controls="' + p + 'sugg" aria-autocomplete="list">' +
          '<ul class="pb-sugg" id="' + p + 'sugg" role="listbox" hidden></ul>' +
        '</div>' +
        '<div class="pb-hint"><span class="pb-enthint">Tapez au moins 3 lettres.</span> <button type="button" class="pb-link pb-noent">Je ne trouve pas mon entreprise</button></div>' +
        '<div class="pb-opco" hidden></div>' +
        '<div class="pb-err pb-eent"></div>' +
        '<div class="pb-two">' +
          '<div><label for="' + p + 'prenom">Prénom</label><input type="text" id="' + p + 'prenom" class="pb-prenom" autocomplete="given-name" placeholder="Camille"><div class="pb-err pb-eprenom"></div></div>' +
          '<div><label for="' + p + 'tel">Téléphone</label><input type="tel" id="' + p + 'tel" class="pb-tel" autocomplete="tel" placeholder="06 12 34 56 78"><div class="pb-err pb-etel"></div></div>' +
        '</div>' +
        '<label for="' + p + 'email">E-mail professionnel</label>' +
        '<input type="email" id="' + p + 'email" class="pb-email" autocomplete="email" placeholder="camille.martin@entreprise.fr">' +
        '<div class="pb-err pb-eemail"></div>' +
        '<label id="' + p + 'nblab">Combien de personnes à former ? <i>facultatif</i></label>' +
        '<div class="pb-chips" role="group" aria-labelledby="' + p + 'nblab"></div>' +
        '<input type="text" name="_gotcha" class="pb-hp" tabindex="-1" autocomplete="off" aria-hidden="true">' +
        '<button class="pb-btn pb-submit" type="submit">Être rappelé &rarr;</button>' +
        '<div class="pb-err pb-esend"></div>' +
        '<p class="pb-legal">Vos données servent uniquement à traiter votre demande. <a href="/mentions-legales.html#donnees-personnelles">Confidentialité</a></p>' +
      '</form>' +
      '<div class="pb-view pb-v3 pb-done" hidden>' +
        '<div class="pb-check"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>' +
        '<h3 class="pb-h pb-donetitle">C’est noté.</h3>' +
        '<p class="pb-sub pb-donesub"></p>' +
        '<p>Avant de vous appeler, nous préparons :</p>' +
        '<ol><li>ce que votre OPCO finance, et votre reste à charge ;</li><li>une première trame de programme sur votre besoin ;</li><li>le profil de l’expert qui interviendrait.</li></ol>' +
        '<button class="pb-btn pb-ghost pb-again" type="button">Nouvelle demande</button>' +
      '</div>';
  }

  /* Monte une instance du parcours dans root. Retourne de quoi la piloter de l'extérieur. */
  function monter(root) {
    var n = ++compteur;
    root.innerHTML = gabarit(n);
    root.classList.add('pb-root');
    var q = function (c) { return root.querySelector('.' + c); };
    var st, ctrl = null, tmr = null, list = [], act = -1, panne = false;

    function reset() { st = {besoin: null, autre: '', ent: null, entLibre: '', nb: null}; }
    reset();

    function vue(k) {
      ['pb-v1', 'pb-v2', 'pb-v3'].forEach(function (c, i) { q(c).hidden = (i + 1) !== k; });
    }
    function libBesoin() {
      var d = DOM.filter(function (x) { return x.id === st.besoin; })[0];
      return st.besoin === 'autre' && st.autre ? 'Autre : ' + st.autre : (d ? d.l : '');
    }
    function renderOpts() {
      q('pb-opts').innerHTML = DOM.map(function (d) {
        return '<button type="button" class="pb-opt" data-id="' + d.id + '" aria-pressed="' + (st.besoin === d.id) + '">' + icone(d) + '<span>' + d.l + '</span></button>';
      }).join('');
    }
    function etape2(focus) {
      q('pb-pickedtxt').textContent = libBesoin(); vue(2);
      if (focus) q('pb-ent').focus();
    }
    function choisir(id, focus) {
      st.besoin = id; renderOpts();
      if (id === 'autre') { q('pb-autrebox').hidden = false; if (focus) q('pb-autre').focus(); return; }
      q('pb-autrebox').hidden = true; etape2(focus);
    }

    function chercher(texte) {
      if (ctrl) ctrl.abort();
      ctrl = new AbortController();
      var c = ctrl, to = setTimeout(function () { c.abort(); }, 4000);
      return fetch(API + encodeURIComponent(texte), {signal: c.signal}).then(function (r) {
        clearTimeout(to);
        if (!r.ok) throw new Error('http');
        return r.json();
      }).then(function (d) {
        panne = false;
        return (d.results || []).map(function (e) {
          var s = e.siege || {};
          return {n: e.nom_complet || '', s: e.siren || '', v: titre(s.libelle_commune), cp: s.code_postal || '',
                  naf: e.activite_principale || '', t: e.tranche_effectif_salarie || 'NN',
                  i: (e.complements && e.complements.liste_idcc) || []};
        });
      }).catch(function () { if (c === ctrl) panne = true; return null; });
    }
    var ent = q('pb-ent'), sugg = q('pb-sugg');
    function showSugg() {
      if (!list.length) {
        sugg.innerHTML = '<li role="option" aria-disabled="true"><small>Aucun résultat. Vérifiez l’orthographe, ou cliquez sur « Je ne trouve pas mon entreprise ».</small></li>';
      } else {
        sugg.innerHTML = list.map(function (e, k) {
          return '<li role="option" id="pb' + n + '-o' + k + '" data-k="' + k + '" aria-selected="' + (k === act) + '">' + esc(e.n) +
            '<small>' + esc(e.v) + ' ' + esc(e.cp) + ' · SIREN ' + esc(e.s) + '</small></li>';
        }).join('');
      }
      sugg.hidden = false; ent.setAttribute('aria-expanded', 'true');
      ent.setAttribute('aria-activedescendant', act >= 0 ? 'pb' + n + '-o' + act : '');
    }
    function hideSugg() { sugg.hidden = true; ent.setAttribute('aria-expanded', 'false'); act = -1; }
    function prendre(e) {
      st.ent = e; st.entLibre = ''; ent.value = e.n; hideSugg(); q('pb-eent').textContent = '';
      var o = opcoDe(e);
      q('pb-opco').innerHTML = '<div class="pb-oh">' +
        (o.nom ? '<span>Votre OPCO</span><strong>' + esc(o.nom) + '</strong>' : '<strong>OPCO à confirmer</strong>') +
        '<span class="pb-src">' + esc(o.src) + '</span></div><div>' + esc(e.n) + ', ' + esc(e.v) + ' · ' +
        esc(TR[e.t] || 'effectif non renseigné') + '</div><div class="pb-seuil">' + esc(seuil(e.t)) + '</div>';
      q('pb-opco').hidden = false;
    }
    function sansEntreprise(motif) {
      st.ent = null; st.entLibre = ent.value.trim() || 'Entreprise à préciser'; hideSugg();
      q('pb-opco').innerHTML = '<div class="pb-oh"><strong>OPCO à déterminer</strong></div><div>' + esc(motif) + '</div>';
      q('pb-opco').hidden = false; q('pb-eent').textContent = '';
    }

    ent.addEventListener('input', function () {
      st.ent = null; st.entLibre = ''; q('pb-opco').hidden = true;
      var t = ent.value.trim(); clearTimeout(tmr);
      if (t.length < 3) { hideSugg(); return; }
      tmr = setTimeout(function () {
        chercher(t).then(function (r) {
          if (r === null) {
            if (!panne) return;
            hideSugg();
            q('pb-enthint').textContent = 'L’annuaire des entreprises ne répond pas : saisissez simplement le nom, nous ferons la vérification.';
            return;
          }
          q('pb-enthint').textContent = 'Recherche dans l’annuaire public des entreprises.';
          list = r; act = -1; showSugg();
        });
      }, 280);
    });
    ent.addEventListener('keydown', function (e) {
      if (sugg.hidden || !list.length) return;
      if (e.key === 'ArrowDown') { act = (act + 1) % list.length; showSugg(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { act = (act - 1 + list.length) % list.length; showSugg(); e.preventDefault(); }
      else if (e.key === 'Enter' && act >= 0) { prendre(list[act]); e.preventDefault(); }
      else if (e.key === 'Escape') { hideSugg(); e.stopPropagation(); }
    });
    sugg.addEventListener('mousedown', function (e) {
      var li = e.target.closest('li[data-k]');
      if (li) { e.preventDefault(); prendre(list[+li.getAttribute('data-k')]); }
    });
    ent.addEventListener('blur', function () { setTimeout(hideSugg, 120); });
    q('pb-noent').addEventListener('click', function () {
      sansEntreprise('Pas de souci : nous identifierons votre OPCO avec vous pendant l’appel.');
    });

    q('pb-opts').addEventListener('click', function (e) {
      var b = e.target.closest('.pb-opt'); if (b) choisir(b.getAttribute('data-id'), true);
    });
    q('pb-autreok').addEventListener('click', function () {
      var t = q('pb-autre').value.trim();
      if (t.length < 5) { q('pb-eautre').textContent = 'Une phrase suffit, mais il nous faut un peu plus de détail.'; return; }
      q('pb-eautre').textContent = ''; st.autre = t; etape2(true);
    });
    q('pb-back').addEventListener('click', function () { vue(1); });
    var chips = q('pb-chips');
    chips.innerHTML = NB.map(function (x, k) {
      return '<button type="button" class="pb-chip" data-k="' + k + '" aria-pressed="false">' + x + '</button>';
    }).join('');
    chips.addEventListener('click', function (e) {
      var c = e.target.closest('.pb-chip'); if (!c) return;
      var k = +c.getAttribute('data-k');
      st.nb = st.nb === k ? null : k;
      Array.prototype.forEach.call(chips.children, function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-k') === st.nb)); });
    });

    q('pb-v2').addEventListener('submit', function (e) {
      e.preventDefault();
      var prenom = q('pb-prenom').value.trim(), tel = q('pb-tel').value.trim(), mail = q('pb-email').value.trim(), ok = true;
      q('pb-eprenom').textContent = prenom ? '' : 'Indiquez votre prénom.'; if (!prenom) ok = false;
      var ch = tel.replace(/[^0-9]/g, '');
      q('pb-etel').textContent = ch.length >= 10 ? '' : 'Un numéro à 10 chiffres, ou au format international.'; if (ch.length < 10) ok = false;
      q('pb-eemail').textContent = MAIL.test(mail) ? '' : 'Une adresse e-mail valide, par exemple prenom.nom@entreprise.fr.'; if (!MAIL.test(mail)) ok = false;
      if (!st.ent && !st.entLibre) {
        if (ent.value.trim().length >= 2 && panne) sansEntreprise('Nous vérifierons votre entreprise et votre OPCO pendant l’appel.');
        else { q('pb-eent').textContent = 'Choisissez votre entreprise dans la liste, ou cliquez sur « Je ne trouve pas mon entreprise ».'; ok = false; }
      }
      if (!ok) return;

      var e2 = st.ent, o = e2 ? opcoDe(e2) : {nom: null, src: ''};
      var fd = new FormData();
      fd.append('_subject', 'Nouvelle demande Cresceo : ' + libBesoin() + ' (' + (e2 ? e2.n : st.entLibre) + ')');
      fd.append('besoin', libBesoin());
      fd.append('entreprise', e2 ? e2.n : st.entLibre);
      fd.append('siren', e2 ? e2.s : 'à identifier');
      fd.append('ville', e2 ? (e2.v + ' ' + e2.cp).trim() : '');
      fd.append('effectif', e2 ? (TR[e2.t] || 'non renseigné') : 'à identifier');
      fd.append('opco', o.nom || 'à déterminer');
      fd.append('opco_origine', o.src || '');
      fd.append('idcc', e2 ? (e2.i || []).join(', ') : '');
      fd.append('naf', e2 ? e2.naf : '');
      fd.append('prenom', prenom);
      fd.append('telephone', tel);
      fd.append('email', mail);
      fd.append('nb_personnes', st.nb == null ? 'non précisé' : NB[st.nb]);
      fd.append('page', location.pathname + location.hash);
      fd.append('_gotcha', q('pb-hp').value);

      var btn = q('pb-submit'); btn.disabled = true; btn.textContent = 'Envoi en cours…'; q('pb-esend').textContent = '';
      fetch(FORMSPREE, {method: 'POST', body: fd, headers: {'Accept': 'application/json'}}).then(function (r) {
        if (!r.ok) throw new Error('envoi');
        q('pb-donetitle').textContent = 'C’est noté, ' + prenom + '.';
        q('pb-donesub').textContent = 'Un associé Cresceo vous rappelle au ' + tel + ' au plus tard ' + jour(plus2ouvres(new Date())) + '.';
        vue(3);
        if (typeof window.gtag === 'function') window.gtag('event', 'generate_lead', {besoin: st.besoin, opco: o.nom || 'inconnu'});
      }).catch(function () {
        q('pb-esend').innerHTML = 'L’envoi n’a pas abouti. Réessayez, ou écrivez-nous à <a href="mailto:contact@cresceo.fr">contact@cresceo.fr</a>.';
      }).then(function () { btn.disabled = false; btn.innerHTML = 'Être rappelé &rarr;'; });
    });
    q('pb-again').addEventListener('click', function () {
      reset();
      ['pb-ent', 'pb-prenom', 'pb-tel', 'pb-email', 'pb-autre'].forEach(function (c) { q(c).value = ''; });
      q('pb-opco').hidden = true; q('pb-autrebox').hidden = true;
      Array.prototype.forEach.call(chips.children, function (b) { b.setAttribute('aria-pressed', 'false'); });
      renderOpts(); vue(1);
    });

    renderOpts();
    return {
      ouvrir: function (besoin) {
        if (q('pb-v3').hidden === false) return;
        if (besoin) choisir(besoin, false); else vue(st.besoin && q('pb-v2').hidden === false ? 2 : 1);
      },
      focus: function () {
        var f = root.querySelector('.pb-view:not([hidden]) .pb-opt, .pb-view:not([hidden]) input');
        if (f) f.focus();
      }
    };
  }

  /* ---------- Fenêtre ---------- */
  var modal = null, instModal = null, retour = null;
  function creerFenetre() {
    modal = document.createElement('div');
    modal.className = 'pbm';
    modal.hidden = true;
    modal.innerHTML =
      '<div class="pbm-back" data-close></div>' +
      '<div class="pbm-box" role="dialog" aria-modal="true" aria-labelledby="pbm-t">' +
        '<div class="pbm-head">' +
          '<button class="pbm-x" type="button" aria-label="Fermer" data-close>&times;</button>' +
          '<span class="pbm-tag">Diagnostic offert · Sans engagement</span>' +
          '<p class="pbm-t" id="pbm-t">Le bon expert pour vos équipes, trouvé pour vous</p>' +
          '<ol class="pbm-steps"><li>Votre besoin, en 2 clics</li><li>Un associé vous rappelle sous 48 h</li><li>Programme, expert et reste à charge</li></ol>' +
        '</div>' +
        '<div class="pbm-body"></div>' +
      '</div>';
    document.body.appendChild(modal);
    instModal = monter(modal.querySelector('.pbm-body'));
    modal.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) fermer(); });
    document.addEventListener('keydown', function (e) {
      if (modal.hidden) return;
      if (e.key === 'Escape') fermer();
      if (e.key === 'Tab') {
        var f = modal.querySelectorAll('button:not([disabled]), input, textarea, a[href]');
        var vis = Array.prototype.filter.call(f, function (x) { return x.offsetParent !== null && x.tabIndex >= 0; });
        if (!vis.length) return;
        if (e.shiftKey && document.activeElement === vis[0]) { vis[vis.length - 1].focus(); e.preventDefault(); }
        else if (!e.shiftKey && document.activeElement === vis[vis.length - 1]) { vis[0].focus(); e.preventDefault(); }
      }
    });
  }
  function ouvrir(besoin) {
    if (!modal) creerFenetre();
    retour = document.activeElement;
    modal.hidden = false;
    document.documentElement.classList.add('pbm-open');
    instModal.ouvrir(besoin);
    setTimeout(instModal.focus, 30);
  }
  function fermer() {
    modal.hidden = true;
    document.documentElement.classList.remove('pbm-open');
    if (retour && retour.focus) retour.focus();
  }

  /* Un lien mène au parcours s'il vise /besoin, #contact ou #besoin-xx. Renvoie le besoin
     à pré-cocher (ou '' pour aucun), ou null si le lien ne concerne pas le parcours. */
  function cible(href) {
    if (!href) return null;
    var m = /(?:^|\/)besoin(?:\.html)?(?:#(?:besoin-)?([a-z]+))?$/.exec(href);
    if (m) return besoinValide(m[1]) || '';
    m = /#besoin-([a-z]+)$/.exec(href);
    if (m) return besoinValide(m[1]) || '';
    if (/#contact$/.test(href)) return '';
    return null;
  }

  function demarrer() {
    var surPage = document.body.hasAttribute('data-parcours-page');
    var inline = [];
    Array.prototype.forEach.call(document.querySelectorAll('[data-parcours]'), function (el) { inline.push(monter(el)); });

    var b = cible(location.hash ? location.pathname + location.hash : '');
    if (surPage) {
      var h = /^#(?:besoin-)?([a-z]+)$/.exec(location.hash);
      if (h && besoinValide(h[1]) && inline[0]) inline[0].ouvrir(h[1]);
    } else if (b !== null && /#besoin-/.test(location.hash)) {
      ouvrir(b);
    }

    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest('a[href]');
      if (!a) return;
      var bes = cible(a.getAttribute('href'));
      if (bes === null) return;
      e.preventDefault();
      if (surPage && inline[0]) { inline[0].ouvrir(bes || null); inline[0].focus(); return; }
      ouvrir(bes || null);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer);
  else demarrer();
})();
