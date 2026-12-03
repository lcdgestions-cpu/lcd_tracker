// Mini-moteur « dash » : reproduit l'API utilisée par le tableau de bord
// (loader, calc, draw, onData, params) au-dessus de l'API REST d'Airtable.
(function () {
  const SOURCES = {
    reservations_brut: {
      tableId: 'tblnoQj9GsruS2iN3',
      fieldIds: ['fldrlTwkFpK4Rsh56', 'fldCTMuxFzr9SiukV', 'fldDm0rIlrW9NL11Y', 'fldnFvpv5TWnY4KCr', 'fld5g1GWWnqTCar6x', 'fldrbaAkLtFFFaNQd', 'fld1FM1UGTew5zfWo', 'fldZml6KSMWFpe3lw', 'fldqLj0vV7CChylox', 'fld5XucpzGnIbK0ZS', 'fldPp0rRRcRRClRA3'],
    },
    commissions_brut: {
      tableId: 'tblxPEfmQjF8cmEri',
      fieldIds: ['fld88FjHab4gMMaSh', 'fldaebUelIThXs7KD', 'fldzwXQ2RwUgHE2Sn', 'fldnqTX3J7KHTIDnp', 'fldLLWTQStPbGQqNg', 'fldUrZM65Fgpa6gNw', 'fld3hehQuNBNsduDl', 'fldHThd2VdqrACFYr', 'fld0nbpt5edReMmf2', 'fldtLpOpU91U48kJm', 'flduvhW7hzFU3crNn', 'fldYyntOFWO9zZDi9', 'fldnkX5pG1qaryHu0'],
    },
    logements_data: {
      tableId: 'tbl0a0ZXTB1Ig6EQs',
      fieldIds: ['fldbYLEuXR4deeTkf', 'fldhQ6ghvYgfFOhPs', 'fldqJo9GUfI9cOqFs', 'fldKa8auCLlt1FheY', 'fldhwWL4hst72ilYi', 'fldW4FF6rNaET99JB'],
    },
  };

  SOURCES.messages_brut = {
    tableId: 'tbllBZyjXhfXfJvIh',
    fieldIds: ['fldFNuhVy4DXopuSA', 'fldv8maGarres8TlO', 'fldga5a8uxNGNMvGy', 'fldGOp8YV81PM0P3l', 'fldJnYTpodhleVUza', 'fld4AZ8sUG3mRw2QW', 'fldA6VJHWofCfZHf9', 'fldBz9GSCgKCaseWc', 'fld7a1RDhG23UIBNz', 'fldgOGE7e0cNaHQ8U', 'fld8J29FncDmHeEpN', 'fldLuwOypnMz6rKrZ', 'fldVRDqXxssbndgPv', 'fldJHMAeaV1KX24o5'],
    opts: { recentDays: 90, dateField: 'fldga5a8uxNGNMvGy' },
  };

  const DEFAULTS = {
    annee: '', mois: '', plateforme: '', gestion: '', logement: '', mesure: 'revenus',
    arr_logement: '', arr_du: '', arr_au: '', men_logement: '', men_mois: '',
    occ_logement: '', occ_plateforme: '', occ_annee: '', occ_mois: '', jour: '',
    mj_logement: '', mj_cleaner: '', cmp_plateforme: '', cmp_logement: '', cmp_annee: '', cmp_mois: '',
    obj_plateforme: '', obj_logement: '', obj_annee: '', obj_mois: '', obj_cible: '',
    tr_logement: '', tr_isoles: '', perf_plateforme: '', perf_logement: '', perf_annee: '', perf_mois: '',
    cls_annee: '', cls_mois: '', cls_plateforme: '', ai_logement: '', ai_proprietaire: '', ai_annee: '', ai_mois: '', msg_statut: '', msg_source: '', pr_proprietaire: '', pr_plateforme: '', pr_annee: '', pr_mois: '', tab_tick: '',
  };

  const loaders = {}, calcs = {}, draws = {}, listeners = [], raw = {}, cache = {};
  let params = { ...DEFAULTS }, ver = 0, scheduled = false, started = false;

  const data = (name) => {
    if (loaders[name]) return raw[name] || { status: 'loading', data: [] };
    const c = calcs[name];
    if (!c) return { status: 'error', data: [] };
    const k = cache[name];
    if (k && k.ver === ver) return k.r;
    const ins = c.inputs.map(data);
    let r;
    if (ins.some((i) => i.status === 'error')) r = { status: 'error', data: [] };
    else if (ins.some((i) => i.status === 'loading')) r = { status: 'loading', data: [] };
    else {
      try { r = { status: 'ok', data: c.fn(...ins.map((i) => i.data)) }; }
      catch (e) { console.error('calc ' + name, e); r = { status: 'error', data: [], error: e }; }
    }
    cache[name] = { ver, r };
    return r;
  };

  const fmtVal = (el, v) => {
    if (v == null) return '—';
    const f = el.dataset.fmt;
    if (f === 'eur') return window.caFmt.eur.format(v);
    if (f === 'int') return window.caFmt.nb.format(v);
    return String(v);
  };

  function renderAll() {
    for (const [n, fn] of Object.entries(draws)) {
      document.querySelectorAll('[data-draw="' + n + '"]').forEach((el) => {
        try { fn(el); } catch (e) { console.error('draw ' + n, e); }
      });
    }
    document.querySelectorAll('[data-draw][data-source]').forEach((el) => {
      const n = el.dataset.draw;
      if (draws[n] || !/^[ksap]_/.test(n) || !el.dataset.field) return;
      const g = data(el.dataset.source);
      el.classList.toggle('dash-skeleton', g.status === 'loading');
      if (g.status !== 'ok' || !g.data.length) { el.textContent = '—'; return; }
      el.textContent = fmtVal(el, g.data[Number(el.dataset.row || 0)]?.[el.dataset.field]);
    });
    listeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; renderAll(); });
  }

  async function loadOne(name) {
    const src = SOURCES[name], ld = loaders[name];
    if (!src || !ld) return;
    const res = await window.auron.fetchTable(src.tableId, src.fieldIds, src.opts);
    if (!res.ok) throw new Error(res.error);
    const out = ld.fn({ answer: { records: res.records } });
    raw[name] = { status: 'ok', data: out.data };
  }

  async function loadAll() {
    const names = Object.keys(SOURCES).filter((n) => loaders[n]);
    names.forEach((n) => { if (!raw[n]) raw[n] = { status: 'loading', data: [] }; });
    ver++; schedule();
    const errs = [];
    await Promise.all(names.map((n) => loadOne(n).catch((e) => {
      errs.push(e.message || String(e));
      if (!raw[n] || raw[n].status !== 'ok') raw[n] = { status: 'error', data: [] };
    })));
    ver++; schedule();
    return errs;
  }

  window.dash = {
    loader: (name, o) => { loaders[name] = o; },
    calc: (name, o) => { calcs[name] = o; },
    draw: (name, fn) => { draws[name] = fn; },
    onData: (fn) => { listeners.push(fn); },
    params: () => ({ ...params }),
    setParams: (o) => { params = { ...params, ...o }; ver++; schedule(); },
    resetParams: () => { params = { ...DEFAULTS }; ver++; schedule(); },
    data,
    loadAll,
    reload: async (name) => { await loadOne(name); ver++; schedule(); },
    render: () => { ver++; schedule(); },
  };
})();
