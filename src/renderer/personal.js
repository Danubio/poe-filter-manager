/* global Advisor, UI */
// Personalization: the "Playing as" chip, its side panel, and the tip cards that Tiers and
// Item check show. A profile only feeds tips; the filter changes only when a tip is clicked.
(() => {
const { S, ACT, ON, F, K, api, esc, icon, toast, run, busy, setText, render } = App;
const A = Advisor;

// ---------- profile storage (per game, in the app's settings) ----------
const gameNow = () => (S.file ? S.file.game : S.game);
function profile(g) { return A.clean(g, ((S.settings.profiles || {})[g]) || null); }
function saveSettings(part) {
  Object.assign(S.settings, part);
  return run(() => api.setSettings(part));
}
function saveProfile(g, p) {
  const all = Object.assign({}, S.settings.profiles || {});
  if (p) all[g] = A.clean(g, p); else delete all[g];
  return saveSettings({ profiles: all });
}
const tipsOn = () => !(S.file && (S.settings.tipsOff || {})[S.file.path]);
const notNow = (tipId) => !!(S.file && ((S.settings.notNow || {})[S.file.path] || {})[tipId]);

// ---------- the chip in the sidebar ----------
function chip(g) {
  const p = profile(g);
  const set = A.isSet(p);
  return `<button class="playchip${set ? '' : ' empty'}" data-act="pOpen">${UI.art(set ? 'weapon' : 'gem', 22)}<span class="grow"><span class="faint small">${set ? 'Playing as' : 'Tips for your build'}</span><b>${set ? esc(A.who(p)) : 'Tell us what you play'}</b></span><span class="small" style="color:var(--teal)">${set ? 'Edit' : 'Add'}</span></button>`;
}

// ---------- the side panel ----------
function draft() {
  const g = gameNow();
  if (!S.ui.pDraft || S.ui.pDraft.game !== g) S.ui.pDraft = { game: g, p: profile(g), read: null };
  return S.ui.pDraft;
}
function chips(list, on, act, label = x => x) {
  return `<div class="row wrap">${list.map(x => `<button class="chip${on.includes(x) ? ' on' : ''}" data-act="${act}" data-v="${esc(x)}">${esc(label(x))}</button>`).join('')}</div>`;
}
// What the import picked and why ("Bows: Gas Arrow (main skill), equipped Recurve Bow"), then what it couldn't tell.
function pobWhy(read) {
  const why = read.why || {}, rows = [['Main hand', why.main], ['Off hand', why.off], ['Armour', why.defs]].filter(r => r[1]);
  return `${rows.map(([k, v]) => `<p class="small mute"><b>${esc(k)}</b> · ${esc(v)}</p>`).join('')}
    ${(read.notes || []).map(n => `<p class="small" style="color:var(--teal)">${esc(n)}</p>`).join('')}`;
}
// A group the tips need but nobody filled: amber edge and a note saying so.
function group(id, label, body, miss, fromBuild) {
  const m = miss.some(x => x.id === id);
  const flag = m ? `<span class="pill acc">${fromBuild ? "Couldn't tell from your build. Pick one" : 'Pick one'}</span>` : '';
  return `<div class="pgrp${m ? ' pmiss' : ''}" id="pg-${id}">${label || flag ? `<p class="lbl">${esc(label)}${flag}</p>` : ''}${body}</div>`;
}
function missBanner(miss, fromBuild) {
  if (!miss.length) return '';
  const names = miss.map(x => `<button class="plink" data-act="pJump" data-v="${x.id}">${esc(x.name)}</button>`).join(', ');
  return `<div class="pwarn"><b>${icon('warn', 15)} ${fromBuild ? "Your build didn't tell us everything" : 'A few choices are still empty'}</b>
    <p class="small">Still missing: ${names}. Please pick ${miss.length > 1 ? 'them' : 'it'} below. Without ${miss.length > 1 ? 'them' : 'it'}, the tips probably won't cover everything they could for your build.</p></div>`;
}
function huntPicker(g, p) {
  const list = A.baseNames(g), ed = S.ui.pillEdit && S.ui.pillEdit.hunt ? S.ui.pillEdit.k : -1;
  return `<div style="margin-top:8px">${App.pills({ vals: p.hunt, act: 'pHunt', edit: ed, list: 'baselist', id: 'pHuntBox', placeholder: '+ add a base' })}</div>
    <datalist id="baselist">${list.map(b => `<option value="${esc(b)}">`).join('')}</datalist>`;
}
function panel() {
  if (!S.ui.panel) return '';
  const d = draft(), g = d.game, p = d.p, data = A.data(g);
  const cls = A.classOf(g, p.cls);
  const fromBuild = !!d.read, active = fromBuild || A.isSet(p);
  const miss = active ? A.missing(g, p) : [];
  const useText = fromBuild ? 'Filled in from your build. Change it to match.' : cls ? `Filled in with what a ${cls[0]} usually uses. Change it to match your build.` : 'Pick what your build uses.';
  const offNote = !p.off.length && p.main.length ? '<p class="small faint" style="margin-top:6px">None picked. That\'s right for two-hand weapons and dual wielding.</p>' : '';
  const classes = data.classes.map(c => `<button class="pclass${p.cls === c[0] ? ' on' : ''}" data-act="pCls" data-v="${esc(c[0])}"><b>${esc(c[0])}</b><span class="faint small">${esc(c[1])}</span></button>`).join('');
  const read = d.read ? `<div class="pread"><b>Read from your build</b><p class="small mute">${esc([d.read.cls, d.read.asc].filter(Boolean).join(' · ') || 'Class unknown')}${d.read.level ? ', level ' + d.read.level : ''}${d.read.skills.length ? '. Skills: ' + esc(d.read.skills.slice(0, 4).join(', ')) : ''}.</p>
    ${pobWhy(d.read)}<p class="small faint">Check the choices below and change anything that's off.</p></div>` : '';
  return `<div class="pshade" data-act="pClose"></div><aside class="ppanel" role="dialog" aria-label="What you play">
    <div class="phead"><div class="grow"><h2>What you play</h2><p class="small mute">Path of Exile ${g}. Optional. It only gives tips in Tiers and Item check. Nothing changes in your filter until you click one.</p></div><button class="btn icon ghost" data-act="pClose" title="Close">${icon('x', 16)}</button></div>
    <div class="pbody" data-scroll="ppanel">${missBanner(miss, fromBuild)}
      <section><h3>Paste your Path of Building</h3><p class="small faint">A pobb.in, poe.ninja or pastebin link, or the code itself.</p>
        <div class="row" style="margin-top:8px"><input class="input grow" id="pobBox" placeholder="https://pobb.in/…  or  eNrtW…" data-enter="pobRead"><button class="btn sm" data-act="pobRead">Read</button></div>${read}</section>
      <div class="por"><span>or pick</span></div>
      <section><h3>Class</h3>${group('cls', '', `<div class="pclasses">${classes}</div>`, miss, fromBuild)}
        ${cls ? group('asc', 'Ascendancy', chips(cls[2], [p.asc], 'pAsc'), miss, fromBuild) : ''}</section>
      <section><h3>What you use</h3><p class="small faint">${esc(useText)} A to Z.</p>
        ${group('main', 'Main hand', chips(data.main, p.main, 'pMain', A.nice), miss, fromBuild)}
        ${group('off', 'Off hand', chips(data.off, p.off, 'pOff', A.nice) + offNote, miss, fromBuild)}
        ${group('defs', 'Armour you wear', chips(A.DEFS.map(x => x.id), p.defs, 'pDef', id => A.DEFS.find(x => x.id === id).name) + `<p class="small faint" style="margin-top:6px">${esc(A.DEFS.filter(x => p.defs.includes(x.id)).map(x => x.look).join('. ') || 'Pick at least one so armour tips know what to keep.')}</p>`, miss, fromBuild)}</section>
      <section><h3>Bases you're hunting</h3><p class="small faint">Optional.</p>
        ${huntPicker(g, p)}
        ${p.uniques.length ? `<p class="lbl" style="margin:12px 0 6px">Uniques in your build (bases)</p>${chips(p.uniques, p.uniques, 'pUni')}` : ''}</section>
    </div>
    <div class="pfoot"><button class="btn ghost sm" data-act="pNone">I'd rather not say</button><span class="grow"></span><button class="btn pri" data-act="pDone">Done</button></div>
  </aside>`;
}
const toggle = (arr, v) => (arr.includes(v) ? arr.filter(x => x !== v) : arr.concat(v));
Object.assign(ACT, {
  pOpen: () => { S.ui.pDraft = null; S.ui.pillEdit = null; S.ui.panel = true; render(); setTimeout(() => { const b = document.getElementById('pobBox'); if (b) b.focus(); }, 0); },
  pClose: () => { S.ui.panel = false; S.ui.pDraft = null; S.ui.pillEdit = null; render(); },
  pCls: el => { const d = draft(); d.p = d.p.cls === el.dataset.v ? A.blank() : Object.assign(A.defaults(d.game, el.dataset.v), { hunt: d.p.hunt, uniques: d.p.uniques }); render(); },
  pAsc: el => { const d = draft(); d.p.asc = d.p.asc === el.dataset.v ? '' : el.dataset.v; render(); },
  pMain: el => { const d = draft(); d.p.main = toggle(d.p.main, el.dataset.v); render(); },
  pOff: el => { const d = draft(); d.p.off = toggle(d.p.off, el.dataset.v); render(); },
  pDef: el => { const d = draft(); d.p.defs = toggle(d.p.defs, el.dataset.v); render(); },
  pUni: el => { const d = draft(); d.p.uniques = toggle(d.p.uniques, el.dataset.v); render(); },
  pNone: async () => { await saveProfile(gameNow(), null); S.ui.panel = false; S.ui.pDraft = null; S.ui.pillEdit = null; render(); toast('No build saved. No tips will show.'); },
  pDone: async () => {
    const d = draft();
    await saveProfile(d.game, A.isSet(d.p) ? d.p : null);
    S.ui.panel = false; S.ui.pDraft = null; S.ui.pillEdit = null; S.ui.tierSec = null; render();
    if (A.isSet(d.p)) toast(S.file ? `Saved. Tips for your ${A.short(d.p)} are in Tiers and Item check.` : `Saved. Open a filter to see tips for your ${A.short(d.p)}.`);
  },
  pobRead: async () => {
    const box = document.getElementById('pobBox'); if (!box || !box.value.trim()) return;
    const d = draft();
    let input; try { input = A.pobInput(box.value); } catch (e) { toast(e.message, true); return; }
    const xml = await busy('Reading your build…', () => api.pob(input.url || input.code)); if (!xml) return;
    try {
      const r = A.fromPoB(xml, d.game, s => new DOMParser().parseFromString(s, 'text/xml'));
      d.p = Object.assign(r.profile, { hunt: d.p.hunt }); d.read = r.read; // a build doesn't say what you hunt, so keep the list render(); toast('Build read. Check the choices, then Done.');
    } catch (e) { toast(e.message, true); }
  }
});
// Names typed or picked for "Bases you're hunting": matched to a known base whatever the capitals, unknown ones kept with a warning.
function huntNames(d, v) {
  const known = A.baseNames(d.game);
  return v.split(/\s*,\s*/).filter(Boolean).map(x => {
    const name = known.find(b => b.toLowerCase() === x.toLowerCase());
    if (!name) toast(`"${x}" isn't a weapon or armour base we know. Kept anyway; check the spelling.`);
    return name || x;
  });
}
Object.assign(ACT, {
  pHuntAdd: el => {
    const v = el.value.trim(); if (!v) return;
    const d = draft(), names = huntNames(d, v);
    d.p.hunt = [...new Set(d.p.hunt.concat(names))].sort();
    render(); App.pillFocus('#pHuntBox');
  },
  pHuntRm: el => { const d = draft(); d.p.hunt = d.p.hunt.filter((x, k) => k !== Number(el.dataset.k)); render(); },
  pHuntEdit: el => { S.ui.pillEdit = { hunt: true, k: Number(el.dataset.k) }; render(); App.pillFocus(); },
  pHuntCancel: () => { S.ui.pillEdit = null; render(); },
  pHuntSet: el => {
    const e = S.ui.pillEdit, k = Number(el.dataset.k);
    if (!e || !e.hunt || e.k !== k) return;
    S.ui.pillEdit = null;
    const d = draft(), rest = d.p.hunt.filter((x, n) => n !== k);
    d.p.hunt = [...new Set(rest.concat(huntNames(d, el.value.trim())))].sort();
    render();
  },
  pJump: el => { const t = document.getElementById('pg-' + el.dataset.v); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.ui.panel) { S.ui.panel = false; S.ui.pDraft = null; S.ui.pillEdit = null; render(); } });

// ---------- tips ----------
// Every tip for the open filter, with .applied (written into it) and .open (waiting for a choice).
function tips() {
  if (!S.file || !S.model) return [];
  const g = S.file.game, p = profile(g);
  if (!A.isSet(p)) return [];
  let list;
  try { list = A.tips(S.model, p, g, K); } catch { return []; }
  for (const t of list) t.open = !t.applied && !notNow(t.id);
  return list;
}
function card(t, opts = {}) {
  const done = t.applied && t.actions.find(a => a.id === t.applied);
  if (done) {
    return `<div class="tipcard done"><span class="tipmark">${icon('tick', 14)}</span><div class="grow"><b>${esc(t.title)}: ${esc(done.done)}</b><p class="small mute">Written into this filter as its own rule, tagged "Personal". Save to use it in game.</p></div>
      ${t.actions.length > 1 ? t.actions.filter(a => a.id !== t.applied).map(a => `<button class="btn sm" data-act="tipDo" data-t="${t.id}" data-a="${a.id}">${esc(a.label)} instead</button>`).join('') : ''}<button class="btn sm ghost" data-act="tipUndo" data-t="${t.id}">${icon('undo', 14)}Undo</button></div>`;
  }
  return `<div class="tipcard"><span class="tipmark">${icon('spark', 14)}</span><div class="grow"><span class="tiplbl">Tip for your ${esc(t.who)}${opts.here ? ' · ' + esc(opts.here) : ''}</span><b>${esc(t.title)}</b><p class="small mute">${esc(t.why)}</p>
    <div class="row wrap" style="margin-top:10px">${t.actions.map((a, i) => `<button class="btn sm${i === 0 ? ' tealbtn' : ''}" data-act="tipDo" data-t="${t.id}" data-a="${a.id}">${esc(a.label)}</button>`).join('')}<button class="btn sm ghost" data-act="tipNo" data-t="${t.id}">Not now</button></div></div></div>`;
}
function bar(list) {
  const g = S.file.game, p = profile(g);
  if (!A.isSet(p)) return `<div class="tipbar empty">${icon('spark', 14)}<span class="grow">Tell the app what you play and it suggests which tiers you can quiet down.</span><button class="btn sm" data-act="pOpen">Tell us what you play</button></div>`;
  const open = list.filter(t => t.open).length, applied = list.filter(t => t.applied).length, later = list.filter(t => !t.applied && !t.open).length;
  return `<div class="tipbar">${icon('spark', 14)}<span class="grow"><b>Tips for your ${esc(A.short(p))}</b> <span class="faint small">${open} open${applied ? ` · ${applied} in this filter` : ''}${later ? ` · ${later} set aside <button class="linkbtn" data-act="tipBack">bring back</button>` : ''}</span></span>
    <label class="row small"><span class="mute">Show tips</span><button class="toggle${tipsOn() ? ' on' : ''}" role="switch" aria-checked="${tipsOn()}" data-act="tipsToggle"></button></label></div>`;
}
function setNotNow(id, on) {
  const all = JSON.parse(JSON.stringify(S.settings.notNow || {}));
  const mine = all[S.file.path] || {};
  if (on) mine[id] = true; else if (id) delete mine[id]; else Object.keys(mine).forEach(k => delete mine[k]);
  all[S.file.path] = mine;
  return saveSettings({ notNow: all });
}
Object.assign(ACT, {
  tipDo: el => {
    const t = tips().find(x => x.id === el.dataset.t); if (!t) return;
    const a = t.actions.find(x => x.id === el.dataset.a); if (!a) return;
    let text; try { text = A.apply(S.text, profile(S.file.game), S.file.game, K, t.id, a.id); } catch (e) { toast(e.message, true); return; }
    setText(text, `Tip: ${t.title}: ${a.done}`);
    toast(`Done: ${t.title.toLowerCase()}, ${a.done}. Undo is on the card.`);
  },
  tipUndo: el => {
    const t = tips().find(x => x.id === el.dataset.t);
    setText(A.remove(S.model, el.dataset.t), `Tip undone: ${t ? t.title : el.dataset.t}`);
    toast('Undone. The filter is back to how it was for these items.');
  },
  tipNo: async el => { await setNotNow(el.dataset.t, true); render(); },
  tipBack: async () => { await setNotNow(null, false); render(); },
  tipsToggle: async () => {
    const all = Object.assign({}, S.settings.tipsOff || {});
    if (tipsOn()) all[S.file.path] = true; else delete all[S.file.path];
    await saveSettings({ tipsOff: all }); render();
  }
});

window.Personal = { chip, panel, tips, card, bar, tipsOn, profile };
})();
