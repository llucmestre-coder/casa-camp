/* Casa Camp — pantalla de compra (compra.html; en Lluc, 13/11/2026: substitueix el full lateral). Una pàgina, sense
   compte: lots → dades → pagament. Serveix per al lot, la mitja canal i la canal sencera. Textos: PLA-COPY.md §2. Les
   dades i les regles vénen de js/dades.js i js/magatzem.js; aquí només hi ha la interfície.
   La quantitat arriba de la fitxa de la home (`?lots=N`) i es manté a l'adreça. El pagament és a pagament.html
   (js/pagament.js), només amb `?presentacio`. Sense, el pas 3 diu que ara es demana per telèfon i no es desa res
   (§8.A: cap èxit que no ha passat). */
(function () {
  'use strict';

  const D = window.CassovallDades;
  const M = window.CassovallMagatzem;
  const C = window.CasaCamp;
  const esc = C.esc;

  const TEL = D.contacte.telefons[0];
  const TEL_HREF = 'tel:+34' + TEL.replace(/\s+/g, '');
  const TITOLS = { lot: 'Demana el teu lot', 'mitja-canal': 'Demana mitja canal', canal: 'Demana una canal sencera' };
  const NOMS_CANAL = { 'mitja-canal': 'Mitja canal', canal: 'Canal sencera' };
  // El resum de l'esquerra: els mateixos noms i fotos que el de la pàgina de pagament
  const NOMS = { lot: 'Lot de vedella de 5 kg', 'mitja-canal': 'Mitja canal', canal: 'Canal sencera' };
  const FOTOS = { lot: 'assets/fotos/lot-840.webp', 'mitja-canal': 'assets/fotos/canal.webp', canal: 'assets/fotos/canal.webp' };

  // En l'ordre de la pàgina: el primer amb error és el que rep el focus
  const camps = ['cp', 'poblacio', 'adreca', 'nom', 'cognoms', 'telefon', 'email'];
  const el = (id) => document.getElementById(id);

  // `mode` ('recollida' | 'casa'): com el vol, res triat d'entrada (es tria abans de cap dada; el pastor, 15/11/2026).
  // `poble`: si el CP és de diversos pobles. `sub`: la subscripció, sense freqüència triada d'entrada. `noAvis`: la casella de la P45.
  const S = { producte: 'lot', lots: 1, mode: null, poble: null, sub: { on: false, freq: null }, noAvis: false, cpAnterior: '' };

  const aPart = () => !D.productes[S.producte].ocupaPlaces;
  const maxLots = () => (S.producte === 'lot' ? M.maxLotsPerComanda('lot') || M.placesPerTanda() : 1);

  // La quantitat es manté a l'adreça: en tornar enrere des del pagament o en recarregar, és la que s'havia triat
  function desaLotsURL() {
    if (S.producte !== 'lot') return;
    const u = new URL(location.href);
    if (u.searchParams.get('lots') === String(S.lots)) return;
    u.searchParams.set('lots', S.lots);
    history.replaceState(null, '', u);
  }

  /* ---------- Pas 1: quantitat i tanda ---------- */

  function previsio() {
    return M.previsioAssignacio(S.lots, S.producte);
  }

  function liniaTanda() {
    const a = previsio();
    if (!a.ok) return '';
    if (aPart()) return 'No va per tandes. Un cop pagada, et truquem per quedar el dia.';
    if (a.motiu === 'hi-cap') {
      if (S.producte === 'lot' && a.primera.placesLliures === S.lots) return 'Amb els teus lots, la tanda queda plena i es tanca. Ara la preparem.';
      return `Entra a la tanda oberta fins al ${C.dataCurta(a.dataLimit)}, o fins que s'ompli.`;
    }
    const lliures = a.primera.placesLliures;
    const cap = lliures > 0 ? `només hi caben ${lliures} ${lliures === 1 ? 'lot més' : 'lots més'}` : 'ja no hi caben més lots';
    return `En aquesta tanda ${cap} i en demanes ${S.lots}. ${C.fraseTandaSeguent(a.dataLimit)}`;
  }

  const opcionsEnviament = () => (aPart() ? { lots: S.lots } : { mode: S.mode, poble: S.poble, lots: S.lots });
  // Recollida a Sort (la pot triar tothom): la pàgina no demana codi postal, població ni adreça
  const recollidaSort = () => !aPart() && S.mode === 'recollida';
  // Ens l'han de portar: «A casa» o, per a les canals (no van per tandes), sempre
  const portem = () => aPart() || S.mode === 'casa';

  function etiquetes() {
    // Sense triar com el vol, cap codi postal compta (si no, un CP de Catalunya ja donaria un preu)
    const r = C.resumCompra(S.producte, S.lots, portem() ? el('f-cp').value : '', opcionsEnviament());
    r.concepte = S.producte === 'lot' ? `Lots (${S.lots} × ${r.unitari})` : NOMS_CANAL[S.producte];
    return r;
  }

  /* ---------- Com el vol (el pastor, 15/11/2026) i enviament segons el codi postal ---------- */

  const REC = D.enviament.rodalies.recollida;
  const TXT_TRUCA = `De moment no enviem fora de Catalunya. Truca’ns al <a href="${TEL_HREF}">${esc(TEL)}</a> i en parlem.`;
  const TXT_FORA = `De moment no enviem fora de Catalunya. Pots venir a buscar-lo a ${esc(REC.nom)} o trucar-nos al <a href="${TEL_HREF}">${esc(TEL)}</a>. <button type="button" class="enllac-boto" id="passa-recollida">El recullo a ${esc(REC.nom)}</button>`;

  // «Recullo a Sort | Envia-m'ho a casa», res triat d'entrada. Les canals no en porten: no van per tandes.
  function htmlTria() {
    if (aPart()) return '';
    const radio = (valor, text) => `<label><input type="radio" name="env-mode" value="${valor}"${S.mode === valor ? ' checked' : ''}>${text}</label>`;
    let h = `<div class="segment" role="radiogroup" aria-label="Com vols rebre el lot">${radio('recollida', 'Recullo a ' + esc(REC.nom))}${radio('casa', 'Envia-m’ho a casa')}</div>`;
    if (S.mode === 'recollida') h += `<p class="nota entra"><strong>Sense cost.</strong> ${esc(REC.lloc)} · ${esc(REC.horari)}</p>`;
    else if (!S.mode) h += '<p class="nota">Tria com el vols per poder continuar.</p>';
    return h;
  }

  // A casa, sota el codi postal: Sort (o, si el CP és de diversos pobles, píndoles amb el preu a dins), resta de
  // Catalunya (una frase amb el preu per caixa) i fora (no s'hi envia: recollir-lo a Sort o trucar).
  function htmlZona() {
    if (!portem()) return '';
    const cp = el('f-cp').value;
    const env = D.costEnviament(cp, opcionsEnviament());
    if (!env.valid) return cp.trim() === '' ? '<p class="nota">Posa el codi postal i et diem què costa portar-te’l.</p>' : '';
    if (!env.enviable) return `<p class="nota entra">${aPart() ? TXT_TRUCA : TXT_FORA}</p>`;
    if (aPart()) return '';
    if (env.zona === 'catalunya') return `<p class="nota entra">Enviem a tota Catalunya, en fred, a <strong>${esc(env.etiqueta)} per caixa</strong>.</p>`;
    let h = '';
    if (env.pobles.length > 1) {
      h += `<fieldset class="pindoles"><legend class="legend-p">Quin poble?</legend>${env.pobles.map((p) => `<label class="pindola"><input type="radio" name="env-poble" value="${esc(p.nom)}"${S.poble === p.nom ? ' checked' : ''}>${esc(p.nom)}<small>${esc(p.etiqueta)}</small></label>`).join('')}</fieldset>`;
    }
    const preu = env.complet ? env.etiqueta : null;
    h += env.complet && env.gratis
      ? `<p class="nota"><strong>Sense cost.</strong> A ${esc(env.poble)} te’l portem nosaltres, en fred.</p>`
      : `<p class="nota">Te’l portem nosaltres, en fred${preu ? `, per <strong>${esc(preu)}</strong>` : ''}.</p>`;
    return `<div class="entra">${h}</div>`;
  }

  // El poble on el porta el pastor (rodalies): la població surt d'aquí i no es pregunta
  function pobleRodalies() {
    if (aPart() || S.mode !== 'casa') return '';
    const env = D.costEnviament(el('f-cp').value, opcionsEnviament());
    return env.zona === 'rodalies' ? env.poble || '' : '';
  }

  // L'anell de focus només surt si s'hi ha anat amb el teclat: amb el ratolí o el dit, no (en Lluc, 26/12/2026)
  const ambTeclat = (e) => !!e && e.matches(':focus-visible');

  // Repinta una caixa només si l'HTML ha canviat, i el focus (si hi era dins) torna al mateix control
  function repinta(caixa, h) {
    if (caixa.dataset.h === h) return;
    const a = document.activeElement;
    const clau = a && caixa.contains(a) && a.name ? [a.name, a.value] : null;
    const anell = ambTeclat(a);
    caixa.dataset.h = h;
    caixa.innerHTML = h;
    if (clau) {
      const nou = Array.from(caixa.querySelectorAll('input')).find((i) => i.name === clau[0] && i.value === clau[1]);
      if (nou) nou.focus({ focusVisible: anell });
    }
  }

  // Quins camps de l'entrega es veuen (el pastor, 15/11/2026: cap dada que no calgui per al mètode). Recollida: cap.
  // A casa: el codi postal i, quan és d'un lloc on enviem, l'adreça; la població, només fora de les rodalies (a Sort ja
  // la sabem).
  function campsEntrega() {
    const env = D.costEnviament(el('f-cp').value, opcionsEnviament());
    const cp = portem();
    const adreca = cp && env.valid && env.enviable;
    return { cp, adreca, poblacio: adreca && (aPart() || env.zona !== 'rodalies') };
  }

  function renderEnviament() {
    const env = D.costEnviament(el('f-cp').value, opcionsEnviament());
    repinta(el('env-tria'), htmlTria());
    repinta(el('env-zona'), htmlZona());
    // «Continua»: desactivat fins que es tria com el vol (i el poble, si cal); fora de Catalunya, passa a «Truca’ns»
    const fora = portem() && env.valid && !env.enviable;
    const falta = !aPart() && (!S.mode || (S.mode === 'casa' && env.valid && env.enviable && !env.complet));
    el('continua').hidden = fora;
    el('truca').hidden = !fora;
    el('continua').disabled = falta;
    el('avis-tanda').hidden = fora;
    // Fora de Catalunya, a casa, només es pot trucar: cap dada del comprador (el jutge, 15/11/2026)
    el('pas-dades-titol').hidden = fora;
    el('camps-dades').hidden = fora;
    const v = campsEntrega();
    ['cp', 'poblacio', 'adreca'].forEach((c) => {
      el('camp-' + c).hidden = !v[c];
      if (!v[c]) posaError(c, null);
    });
    el('f-notes-label').textContent = portem() ? 'Notes per a l’entrega (opcional)' : 'Notes (opcional)';
  }

  /* ---------- Subscripció (variant B del prototip): només per al lot, apagada d'entrada ---------- */

  function renderSubscripcio() {
    const caixa = el('sub-b');
    const hi = S.producte === 'lot' && M.subscripcioActiva();
    caixa.hidden = !hi;
    if (!hi) return;
    const on = S.sub.on;
    const f = S.sub.freq;
    caixa.classList.toggle('on', on);
    const quins = S.lots === 1 ? 'un lot' : S.lots + ' lots';
    const cobra = `${S.lots === 1 ? 'El primer el pagues ara' : 'El primer cop els pagues ara'}; els següents te’ls cobrem quan es tanca cada tanda. Ho pots aturar quan vulguis.`;
    el('sub-text').textContent = on ? `T’apartem ${quins} ${C.cadaQuan(f)}. ${cobra}` : `Tria cada quan i t’apartem ${quins} cada vegada. ${cobra}`;
    repinta(el('sub-freq'), D.subscripcio.frequenciesSetmanes.map((v) => `<label class="pindola"><input type="radio" name="sub-freq" value="${v}"${on && f === v ? ' checked' : ''}>${esc(C.cadaQuan(v, true))}</label>`).join(''));
    el('sub-detall').hidden = !on;
    if (!on) return;
    const r = M.properesEntregues(f, S.lots, 3);
    el('sub-dates').innerHTML = r.ok ? `Les properes tandes es tanquen: <strong>${r.entregues.map((x) => esc(C.dataMini(x.dataLimit))).join(' · ')}</strong>` : '';
  }

  function render() {
    const lot = S.producte === 'lot';
    el('compra-titol').textContent = TITOLS[S.producte];
    el('r-nom').textContent = NOMS[S.producte];
    if (el('r-foto').getAttribute('src') !== FOTOS[S.producte]) el('r-foto').src = FOTOS[S.producte];
    desaLotsURL();
    el('pas-1-titol').textContent = lot ? '1. Quants lots vols' : '1. Què demanes';
    el('quant').hidden = !lot;
    Moviment.text(el('q-num'), S.lots, 'balanca');
    Moviment.text(el('q-unitat'), S.lots === 1 ? 'lot de 5 kg' : `lots, ${D.pesText(S.lots)}`);
    el('q-menys').disabled = S.lots <= 1;
    el('q-mes').disabled = S.lots >= maxLots();
    const e = etiquetes();
    Moviment.html(el('q-resum'), lot ? `${C.lots(S.lots)} · ${esc(e.preu)} <span>(cada lot, ${D.pesText(1)})</span>` : `${esc(NOMS_CANAL[S.producte])} · ${esc(e.preu)}`);
    const alMaxim = lot && S.lots >= maxLots();
    el('q-max').hidden = !alMaxim;
    if (alMaxim) el('q-max').textContent = `En una comanda hi caben com a màxim ${maxLots()} lots.`;
    el('q-tanda').textContent = liniaTanda();
    el('q-canvi').hidden = lot;
    renderSubscripcio();
    renderDesglos();
  }

  // Amb el lot recurrent encès, sota el total: què es paga avui i què es cobrarà a cada tanda següent
  function liniaRecurrent(e) {
    const hi = S.producte === 'lot' && M.subscripcioActiva() && S.sub.on && !!e.total && !aPart();
    const text = hi ? `Avui pagues ${e.total}. A cada tanda següent, ${e.total} (${C.lots(S.lots)}${e.env.lliurament === 'recull' || e.env.gratis ? '' : ' + enviament'}).` : '';
    ['d-recurrent', 'r-recurrent'].forEach((id) => {
      el(id).hidden = !hi;
      el(id).textContent = text;
    });
  }

  // El desglossament surt dues vegades: al resum de l'esquerra (`r-`, escriptori) i abans del botó (`d-`, mòbil). El CSS
  // n'ensenya un de sol; totes dues còpies porten sempre el mateix.
  function posaXifra(clau, valor, mode) {
    Moviment.text(el('d-' + clau), valor, mode);
    Moviment.text(el('r-' + clau), valor, mode);
  }

  // `mode`: 'suau' (només la xifra, quan canvia la quantitat) o 'balanca' (l'enviament i el total, quan el codi postal és complet)
  function renderDesglos(mode) {
    const e = etiquetes();
    posaXifra('lots', e.concepte);
    posaXifra('lots-imp', e.preu);
    let env = S.mode === 'casa' ? 'Posa el codi postal i te’l calculem' : '—';
    let nota = '';
    if (aPart()) {
      // «Per acordar» és text nou (no és a PLA-COPY.md); la nota és la de PLA-COPY.md §4.8
      env = 'Per acordar';
      nota = 'Et trucarem per quedar el dia que te la portem.';
      if (e.env.valid && !e.env.enviable) { env = 'No s’hi envia'; nota = ''; }
    } else if (S.mode && e.env.valid) {
      if (!e.env.enviable) {
        env = 'No s’hi envia';
      } else if (!e.env.complet) {
        env = '—'; // la frase que diu què falta triar és al costat de la tria, no aquí
      } else if (e.env.lliurament === 'recull') {
        env = '0 €';
      } else if (e.env.lliurament === 'repartiment-propi') {
        env = e.env.etiqueta;
      } else {
        env = e.env.etiqueta;
        nota = e.env.caixes > 1 ? `Te’l portem en ${e.env.caixes} caixes.` : '';
      }
    }
    posaXifra('env', env, mode);
    const total = (aPart() && e.env.valid && !e.env.enviable ? null : e.total) || '—';
    posaXifra('total', total, mode);
    el('r-total').parentElement.classList.toggle('cp-pendent', total === '—');
    liniaRecurrent(e);
    el('d-nota').textContent = nota;
    el('r-nota').textContent = nota;
    renderEnviament();
  }

  el('q-menys').addEventListener('click', () => {
    S.lots = Math.max(1, S.lots - 1);
    render();
  });
  el('q-mes').addEventListener('click', () => {
    S.lots = Math.min(maxLots(), S.lots + 1);
    render();
  });
  el('q-canvi-boto').addEventListener('click', () => {
    S.producte = 'lot';
    S.lots = 1;
    render();
  });

  /* ---------- Pas 2: dades i validació (en sortir del camp; els errors no esborren res) ---------- */

  const MISSATGES = {
    nom: { buit: 'Escriu el teu nom.' },
    cognoms: { buit: 'Escriu els cognoms.' },
    telefon: { buit: 'Escriu un telèfon perquè et puguem trucar.', format: 'Aquest telèfon no sembla complet. Ha de tenir 9 xifres.' },
    email: { buit: 'Escriu el teu correu: t’hi enviem la confirmació.', format: 'A aquest correu li falta alguna cosa. Ha de ser com nom@exemple.com.' },
    adreca: { buit: 'Escriu l’adreça on vols rebre la comanda.' },
    cp: { buit: 'Escriu el codi postal: el necessitem per calcular l’enviament.', format: 'El codi postal té 5 xifres.', provincia: 'De moment no enviem a aquest codi postal. Truca’ns al ' + TEL + ' i en parlem.' },
    poblacio: { buit: 'Escriu la població.' },
  };

  // Només el que es veu: qui recull no envia CP, població ni adreça; a Sort, la població és la del poble
  const valorsClient = () => ({
    nom: el('f-nom').value,
    cognoms: el('f-cognoms').value,
    telefon: el('f-telefon').value,
    email: el('f-email').value,
    adreca: recollidaSort() ? '' : el('f-adreca').value,
    cp: recollidaSort() ? '' : el('f-cp').value,
    poblacio: recollidaSort() ? '' : pobleRodalies() || el('f-poblacio').value,
    notes: el('f-notes').value,
  });

  // Els errors dels camps amagats no compten: si el CP no és bo, l'adreça encara no surt i l'error és el del CP
  function erroresClient() {
    const v = valorsClient();
    const r = M.validaClient(v, { sensAdreca: recollidaSort() });
    const errors = Object.assign({}, r.errors);
    if (!v.cognoms.trim()) errors.cognoms = 'buit';
    ['cp', 'poblacio', 'adreca'].forEach((c) => {
      if (el('camp-' + c).hidden) delete errors[c];
    });
    return errors;
  }

  function posaError(camp, motiu) {
    const input = el('f-' + camp);
    const err = el('f-' + camp + '-err');
    const caixa = input.closest('.camp');
    caixa.classList.toggle('amb-error', !!motiu);
    if (motiu) {
      input.setAttribute('aria-invalid', 'true');
      err.textContent = MISSATGES[camp][motiu] || MISSATGES[camp].buit;
      err.hidden = false;
    } else {
      input.removeAttribute('aria-invalid');
      err.hidden = true;
      err.textContent = '';
    }
  }

  camps.forEach((c) => {
    const input = el('f-' + c);
    input.addEventListener('blur', () => posaError(c, erroresClient()[c]));
    input.addEventListener('input', () => {
      if (input.closest('.camp').classList.contains('amb-error') && !erroresClient()[c]) posaError(c, null);
      if (c === 'cp') {
        // Un altre codi postal: el poble triat (si n'hi havia) ja no hi val; el mètode es queda
        const net = input.value.replace(/\s+/g, '');
        if (net !== S.cpAnterior) {
          S.cpAnterior = net;
          S.poble = null;
        }
        renderDesglos('balanca');
      }
    });
  });

  // Com el vol, el poble i «El recullo a Sort» de fora de Catalunya (tot canvia el desglossament; res no es desa fins a pagar)
  function triaMode(mode) {
    S.mode = mode;
    if (mode === 'recollida') S.poble = null;
    renderDesglos('balanca');
  }
  el('env-tria').addEventListener('change', (e) => {
    if (e.target.name === 'env-mode') triaMode(e.target.value);
  });
  el('env-zona').addEventListener('change', (e) => {
    if (e.target.name !== 'env-poble') return;
    S.poble = e.target.value;
    renderDesglos('balanca');
  });
  el('env-zona').addEventListener('click', (e) => {
    if (e.target.id !== 'passa-recollida') return;
    const anell = ambTeclat(e.target);
    triaMode('recollida');
    const r = el('env-tria').querySelector('input[value="recollida"]');
    if (r) r.focus({ focusVisible: anell });
  });
  el('sub-freq').addEventListener('change', (e) => {
    if (e.target.name !== 'sub-freq') return;
    S.sub = { on: true, freq: Number(e.target.value) };
    renderSubscripcio();
    liniaRecurrent(etiquetes());
  });
  el('sub-treu').addEventListener('click', () => {
    const anell = ambTeclat(document.activeElement);
    S.sub = { on: false, freq: null };
    renderSubscripcio();
    liniaRecurrent(etiquetes());
    const primera = el('sub-freq').querySelector('input');
    if (primera) primera.focus({ focusVisible: anell });
  });
  el('f-no-avisos').addEventListener('change', (e) => {
    S.noAvis = e.target.checked;
  });

  el('continua').addEventListener('click', () => {
    const errors = erroresClient();
    camps.forEach((c) => posaError(c, errors[c]));
    const claus = camps.filter((c) => errors[c]);
    const avis = el('avis-errors');
    if (claus.length) {
      avis.textContent = `Hi ha ${claus.length} ${claus.length === 1 ? 'camp' : 'camps'} per revisar. Els tens marcats en vermell.`;
      avis.hidden = false;
      el('f-' + claus[0]).focus();
      return;
    }
    avis.hidden = true;
    passaAlPagament();
  });

  /* ---------- Pas 3: cap a la pàgina de pagament (en Lluc, 07/11/2026) ----------
     Amb `?presentacio`, la comanda es desa a sessionStorage i el comprador passa a pagament.html, una pàgina de pagament
     a part (com la d'una passarel·la). Sense presentació, o si el navegador no deixa desar res, el pas 3 diu que ara
     es demana per telèfon: cap pagament que no es pot fer (§8.A). */

  function senseWeb(titol, text) {
    el('pas-3-cos').innerHTML = `<div class="sense-pagament"><h4>${titol}</h4><p>${text}</p><p class="telefon-gran">${esc(TEL)}</p><a class="boto" href="${TEL_HREF}">Truca</a></div>`;
    el('pas-3').hidden = false;
    el('pas-3').scrollIntoView({ block: 'start', behavior: 'auto' });
    const primer = el('pas-3').querySelector('a[href], button');
    if (primer) primer.focus();
  }

  function passaAlPagament() {
    if (!M.presentacio()) {
      senseWeb('De moment, les comandes per telèfon', 'Encara no cobrem per la web. Truca’ns i digues-nos què vols.');
      return;
    }
    // La subscripció només va amb el lot, i només si està encesa; la P45 (avisos de tanda nova) va amb la comanda
    const subscripcio = S.producte === 'lot' && S.sub.on && M.subscripcioActiva() ? { frequenciaSetmanes: S.sub.freq } : null;
    const ok = C.comandaEnCurs.desa({ producte: S.producte, lots: S.lots, client: valorsClient(), enviament: aPart() ? null : { mode: S.mode, poble: S.poble }, subscripcio, avisosTanda: !S.noAvis });
    if (!ok) {
      senseWeb('Aquest navegador no ens deixa continuar', 'Per acabar la comanda, truca’ns i te la prenem per telèfon.');
      return;
    }
    location.href = C.ambPresentacio('pagament.html');
  }

  /* ---------- Arrencada ----------
     Si en aquesta pestanya hi ha una comanda a mitges (s'ha tornat de la pàgina de pagament), la pàgina surt amb el que
     ja s'havia escrit. La quantitat de l'adreça (`?lots=N`, de la fitxa de la home) mana sobre la desada. */
  function arrenca() {
    const c = C.comandaEnCurs.llegeix();
    if (c) {
      camps.concat('notes').forEach((k) => {
        if (c.client[k] !== undefined) el('f-' + k).value = c.client[k];
      });
      S.producte = D.productes[c.producte] ? c.producte : 'lot';
      S.lots = c.lots;
      S.cpAnterior = String(c.client.cp || '').replace(/\s+/g, '');
      S.mode = c.enviament ? c.enviament.mode : null;
      S.poble = c.enviament ? c.enviament.poble : null;
      S.sub = { on: !!c.subscripcio, freq: c.subscripcio ? c.subscripcio.frequenciaSetmanes : null };
      S.noAvis = c.avisosTanda === false;
      el('f-no-avisos').checked = S.noAvis;
    }
    const n = Math.floor(Number(new URLSearchParams(location.search).get('lots')));
    if (S.producte === 'lot' && n > 0) S.lots = n;
    S.lots = Math.max(1, Math.min(Number(S.lots) || 1, maxLots()));
    el('cp-torna').href = C.ambPresentacio('index.html#lot');
    Moviment.silenci(render); // en entrar, els valors ja són al seu lloc: res no s'hi mou
  }

  if (M.presentacio()) el('continua').textContent = 'Continua al pagament';
  arrenca();
})();
