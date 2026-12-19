/* global FilterLib, Keywords, Themes, UI */
// App core: state, the shell (sidebar + top bar), files, undo and saving.
// Screens register themselves in App.SCREENS (screens.js, editor.js).
(() => {
const F = FilterLib, K = Keywords, api = window.api, { esc, icon } = UI;
const $ = id => document.getElementById(id);

const S = window.S = {
  settings: { welcomed: false, game: 2, profiles: {}, tipsOff: {}, notNow: {} }, folders: {}, game: 2, lists: { 1: null, 2: null },
  libSel: null, cache: new Map(),
  file: null, text: '', saved: '', model: null, groups: [], undo: [], notes: [], savedAt: 0,
  view: 'library', selBlocks: null, ruleBi: null, ui: {}
};
const SCREENS = {};
const ACT = {};   // click handlers: data-act="name"
const ON = {};    // change/input handlers: data-on="name" (change), data-live="name" (input)

// ---------- small helpers ----------
let toastT;
function toast(msg, err) { const t = $('toast'); t.textContent = msg; t.className = 'show' + (err ? ' err' : ''); clearTimeout(toastT); toastT = setTimeout(() => { t.className = ''; }, 3200); }
async function run(fn) { try { return await fn(); } catch (e) { toast(e.message || String(e), true); return undefined; } }
async function busy(msg, fn) {
  const d = document.createElement('div'); d.className = 'busy'; d.textContent = msg; document.body.appendChild(d);
  try { return await run(fn); } finally { d.remove(); }
}
function ask(title, fields, okLabel) {
  return new Promise(resolve => {
    $('mtitle').textContent = title;
    $('mok').textContent = okLabel || 'OK';
    $('mbody').innerHTML = fields.map(f => f.type === 'select'
      ? `<label>${esc(f.label)}<select class="input" id="m-${f.id}">${f.options.map(o => `<option value="${esc(o.value)}"${o.value === f.value ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>`
      : f.type === 'text' ? `<p class="mute">${esc(f.label)}</p>`
      : `<label>${esc(f.label)}<input class="input" id="m-${f.id}" value="${esc(f.value || '')}"></label>`).join('');
    $('modal').hidden = false;
    const first = $('mbody').querySelector('input,select'); if (first) { first.focus(); if (first.select) first.select(); } else $('mok').focus();
    const done = ok => { $('modal').hidden = true; $('mform').onsubmit = null; $('mcancel').onclick = null;
      resolve(ok ? Object.fromEntries(fields.filter(f => f.id).map(f => [f.id, $('m-' + f.id).value])) : null); };
    $('mform').onsubmit = e => { e.preventDefault(); done(true); };
    $('mcancel').onclick = () => done(false);
  });
}
const ago = t => { if (!t) return ''; const d = (Date.now() - t) / 1000; return d < 60 ? 'just now' : d < 3600 ? Math.round(d / 60) + ' min ago' : d < 86400 ? Math.round(d / 3600) + ' h ago' : d < 172800 ? 'yesterday' : Math.round(d / 86400) + ' days ago'; };
const when = t => { const d = new Date(t), now = new Date(); const hm = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return 'Today ' + hm;
  const y = new Date(now); y.setDate(now.getDate() - 1); if (d.toDateString() === y.toDateString()) return 'Yesterday ' + hm;
  return d.toLocaleDateString() + ' ' + hm; };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// What the file's header says about where it came from.
function headInfo(head) {
  const v = (head.match(/VERSION:\s*(\S+)/) || [])[1], type = (head.match(/TYPE:\s*(\S+)/) || [])[1];
  const who = /NeverSink/i.test(head) ? 'NeverSink' : /FilterBlade/i.test(head) ? 'FilterBlade' : /PoE Filter Manager/i.test(head) ? 'Made here' : '';
  const strict = type ? type.replace(/^\d-/, '').toLowerCase().replace(/(^|-)\w/g, m => m.toUpperCase()).replace(/-/g, '-') : '';
  return { who, version: v || '', strict, type: type || '' };
}
const STRICT_NAMES = { 'SOFT': 'Soft', 'REGULAR': 'Regular', 'SEMI-STRICT': 'Semi-strict', 'STRICT': 'Strict', 'VERY-STRICT': 'Very strict', 'UBER-STRICT': 'Uber', 'UBER-PLUS-STRICT': 'Uber+' };
const strictName = type => STRICT_NAMES[String(type || '').replace(/^\d-/, '')] || '';

// The first item name a rule mentions, for drawing its label.
function sampleOf(blocks) {
  const b = S.model.blocks[blocks[0]];
  return sampleOfBlock(b);
}
function sampleOfBlock(b) {
  if (!b) return { text: 'Item', kind: 'misc' };
  const bt = b.items.find(i => i.keyword === 'BaseType'), cls = b.items.find(i => i.keyword === 'Class');
  const base = bt && bt.args[0] ? bt.args[0].v : '';
  const c = cls && cls.args[0] ? cls.args[0].v : '';
  const rar = b.items.find(i => i.keyword === 'Rarity');
  let text = base || (c ? c.replace(/ies$/, 'y').replace(/s$/, '') : '') || (rar ? rar.args.map(a => a.v).join('/') + ' item' : b.tags.type ? b.tags.type.split('->').pop() : 'Any item');
  if (/^(Normal|Magic|Rare|Unique)/.test(text) && !base && !c) text = text;
  return { text, kind: UI.kindFor(c, base) };
}
function lookOf(blocks) {
  const g = S.groups.find(x => x.blocks.includes(blocks[0]));
  const first = S.model.blocks[blocks[0]];
  return { group: g, blocks, style: Object.assign(F.getStyle(first), { visibility: first.kind }), first };
}

// ---------- files ----------
async function loadFolders() {
  S.folders = await run(() => api.folders()) || {};
}
async function loadList(g) {
  const r = await run(() => api.list(g));
  S.lists[g] = r || { dir: S.folders[g], exists: false, files: [], active: null, sounds: [] };
  return S.lists[g];
}
async function loadLists() { await loadFolders(); await Promise.all([loadList(1), loadList(2)]); }
// Parsed copies of library files, for thumbnails and numbers.
async function summary(f) {
  const c = S.cache.get(f.path);
  if (c && c.mtime === f.mtime) return c;
  const text = await run(() => api.read(f.path));
  if (text == null) return null;
  const model = F.parse(text);
  const groups = F.groups(model, 'look');
  const game = f.path.startsWith(S.folders[1] || '\u0000') && !(S.folders[2] && f.path.startsWith(S.folders[2])) ? 1 : 2;
  const info = { mtime: f.mtime, blocks: model.blocks.length, looks: groups.length, hidden: model.blocks.filter(b => b.kind === 'Hide').length,
    problems: F.validate(model, gameOfPath(f.path), K).length, top: topLooks(model, groups, 3), game };
  S.cache.set(f.path, info);
  return info;
}
function gameOfPath(p) {
  const in2 = S.folders[2] && p.startsWith(S.folders[2]), in1 = S.folders[1] && p.startsWith(S.folders[1]);
  if (in1 && in2) return S.folders[2].length > S.folders[1].length ? 2 : 1;
  return in2 ? 2 : 1;
}
function topLooks(model, groups, n) {
  return groups.filter(g => g.kind !== 'Hide' && (g.style.text || g.style.bg || g.style.border))
    .map(g => ({ g, score: Themes.importance(g.style) }))
    .sort((a, b) => b.score - a.score).slice(0, n)
    .map(({ g }) => Object.assign({ style: Object.assign({}, g.style, { visibility: g.kind }) }, sampleOfBlock(model.blocks[g.blocks[0]])));
}
function thumb(info, h = 96) {
  if (!info) return `<div class="scene mini thumb" style="height:${h}px"></div>`;
  const pos = [[30, 42], [64, 66], [44, 92]];
  return `<div class="thumb">${UI.scene(info.top.map((t, i) => ({ x: pos[i][0], y: pos[i][1], style: t.style, text: t.text, kind: t.kind, scale: 0.3, art: 0, beamH: 80, noIcon: true })).map(d => Object.assign(d, { kind: 'none' })), { h, cls: 'mini' })}</div>`;
}

async function openFile(path, view) {
  if (S.file && S.file.path === path) { go(view || S.view); return; }
  if (await closeFile() === false) return;
  const text = await run(() => api.read(path)); if (text == null) return;
  const g = gameOfPath(path);
  const f = (S.lists[g].files || []).find(x => x.path === path) || { path, name: path.split(/[\\/]/).pop().replace(/\.filter$/i, ''), online: false, mtime: Date.now() };
  Object.assign(S, { file: Object.assign({ game: g }, f), text, saved: text, undo: [], notes: [], selBlocks: null, ruleBi: null, savedAt: f.mtime, mtime: f.mtime });
  S.game = g; S.libSel = path;
  reparse();
  go(view || 'looks');
}
async function closeFile() {
  if (S.file && S.text !== S.saved) {
    const r = await ask('Unsaved changes', [{ type: 'text', label: `Save the changes to "${S.file.name}" first?` }, { id: 'a', type: 'select', label: 'Changes', options: [{ value: 'save', label: 'Save them' }, { value: 'drop', label: 'Throw them away' }] }], 'Continue');
    if (!r) return false;
    if (r.a === 'save') await save();
  }
  S.file = null; S.model = null; S.groups = []; S.selBlocks = null;
  return true;
}
function reparse() {
  S.model = F.parse(S.text);
  S.groups = F.groups(S.model, 'look');
  if (S.selBlocks) S.selBlocks = S.selBlocks.filter(i => S.model.blocks[i]);
  if (S.selBlocks && !S.selBlocks.length) S.selBlocks = null;
  if (S.ruleBi != null && !S.model.blocks[S.ruleBi]) S.ruleBi = null;
}
// Every edit goes through here: one undo step and a note for History.
function setText(text, note) {
  if (text === S.text) return;
  if (S.file && S.file.online) { toast('Synced filters are read-only. Duplicate it to make changes.', true); return; }
  S.undo.push({ text: S.text, notes: S.notes.slice() }); if (S.undo.length > 100) S.undo.shift();
  S.text = text; if (note) S.notes.push(note);
  reparse(); render();
}
function undo() { const u = S.undo.pop(); if (!u) return; S.text = u.text; S.notes = u.notes; reparse(); render(); toast('Undone.'); }
function noteText() {
  const uniq = [...new Set(S.notes)];
  if (!uniq.length) return 'Edited by hand';
  return uniq.slice(0, 3).join('; ') + (uniq.length > 3 ? ` and ${uniq.length - 3} more` : '');
}
async function save() {
  if (!S.file || S.file.online || S.text === S.saved) return;
  const mt = await run(() => api.write(S.file.path, S.text, noteText()));
  if (!mt) return;
  S.saved = S.text; S.notes = []; S.savedAt = Date.now(); S.mtime = mt; S.ui.hist = null; S.ui.histDiff = null; S.ui.histSel = null;
  toast("Saved. In game, press reload next to Item Filter to see it.");
  await loadList(S.file.game);
  render();
}
async function createFilter(game, name, text, note, view) {
  const p = await run(() => api.create(game, name, text, note)); if (!p) return;
  await loadList(game);
  S.file = null;
  await openFile(p, view || 'looks');
}

// ---------- shell ----------
const NAV = [['library', 'Library', 'library'], ['looks', 'Looks', 'looks'], ['studio', 'Style studio', 'studio'], ['items', 'Which items', 'items'],
  ['tiers', 'Tiers', 'tiers'], ['check', 'Item check', 'check'], ['sounds', 'Sounds', 'sounds'], ['themes', 'Themes', 'themes'], ['rules', 'Rules', 'rules'], ['history', 'History', 'history']];
function rail() {
  const f = S.file, g = f ? f.game : S.game;
  const active = f && S.lists[g] && S.lists[g].active === f.name;
  const dirty = f && S.text !== S.saved;
  return `<aside class="rail">
    <div class="brand">${UI.logo(28)}<span>Filter<br>Manager</span></div>
    <div class="gamebadge"><span class="gi">${g === 2 ? 'II' : 'I'}</span><div><b>Path of Exile ${g === 2 ? '2' : '1'}</b><div class="faint small">Only PoE ${g} options</div></div></div>
    ${window.Personal ? Personal.chip(g) : ''}
    ${f ? `<div class="editing"><span class="faint small">Editing</span><b title="${esc(f.name)}">${esc(f.name)}</b>${f.online ? '<span class="pill teal">Synced · read-only</span>' : active ? '<span class="small" style="color:var(--green)"><span class="dot"></span> Active in game</span>' : '<span class="faint small">Not the one in game</span>'}</div>` : ''}
    <nav class="nav">${NAV.map(([id, name, ic]) => `<button data-act="go" data-view="${id}" class="${S.view === id || (id === 'library' && S.view === 'new') ? 'on' : ''}"${id !== 'library' && !f ? ' disabled title="Open a filter first"' : ''}>${icon(ic, 17)}${name}</button>`).join('')}</nav>
    <div class="railfoot"><span class="pill acc" style="margin-bottom:8px" title="Vibe coded and under development. Not stable yet. History keeps your last 20 versions.">Early build</span><br>${f ? (dirty ? `<b>Not saved</b> · ${plural(S.undo.length, 'change')}<br>Ctrl+S saves. A backup is kept.` : `Saved ${ago(S.savedAt)} · backup kept`) + '<br>' : ''}After saving, press reload next to Item Filter in game.</div>
  </aside>`;
}
function saveButtons() {
  if (!S.file) return '';
  return `<button class="btn" data-act="undo"${S.undo.length ? '' : ' disabled'}>${icon('undo', 16)}Undo</button><button class="btn pri" data-act="save"${S.text !== S.saved && !S.file.online ? '' : ' disabled'}>${icon('save', 16)}Save</button>`;
}

let renderQueued = false;
function render() {
  const root = $('root');
  const sc = SCREENS[S.view] || SCREENS.library;
  // keep scroll positions and focus across re-renders
  const scrolls = {};
  root.querySelectorAll('[data-scroll]').forEach(el => { scrolls[el.dataset.scroll] = el.scrollTop; });
  const ae = document.activeElement, focusId = ae && ae.id, selStart = ae && 'selectionStart' in ae ? ae.selectionStart : null;
  if (sc.bare) root.innerHTML = sc.render();
  else {
    const body = sc.render();
    root.innerHTML = `<div id="shell">${rail()}<div id="main"><header class="top"><div class="t"><h1>${sc.title()}</h1><div class="sub">${sc.sub ? sc.sub() : ''}</div></div>${sc.actions ? sc.actions() : ''}${sc.noSave ? '' : saveButtons()}</header>
      ${S.file && S.file.online && !sc.noSave ? '<div style="padding:12px 24px 0"><div class="banner info" style="margin:0">' + icon('eye', 16) + 'This filter is synced from pathofexile.com and is read-only here. <button class="btn sm" data-act="duplicate">Duplicate it to edit</button></div></div>' : ''}
      <div id="view" data-scroll="view" class="${sc.fixed ? 'fixed' : ''}">${body}</div></div></div>`;
  }
  if (!sc.bare && window.Personal && S.ui.panel) root.insertAdjacentHTML('beforeend', Personal.panel());
  root.querySelectorAll('[data-scroll]').forEach(el => { if (scrolls[el.dataset.scroll] != null) el.scrollTop = scrolls[el.dataset.scroll]; });
  if (focusId && $(focusId)) { const el = $(focusId); el.focus(); if (selStart != null && el.setSelectionRange) try { el.setSelectionRange(selStart, selStart); } catch { /* not text */ } }
  if (sc.after) sc.after();
}
function go(view) {
  if (view !== 'library' && view !== 'new' && view !== 'welcome' && !S.file) view = 'library';
  if (S.view !== view) { S.view = view; const v = $('view'); if (v) v.scrollTop = 0; document.querySelectorAll('[data-scroll]').forEach(el => { el.scrollTop = 0; }); }
  render();
  const v = $('view'); if (v && S.lastView !== view) { v.scrollTop = 0; S.lastView = view; }
}

// ---------- events ----------
// Screens re-render on every click, so a double click is two clicks on the same thing close together.
let lastClick = { key: '', t: 0 };
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const key = el.dataset.act + '|' + (el.dataset.path || el.dataset.b || '');
  const now = Date.now();
  if (el.dataset.dbl && lastClick.key === key && now - lastClick.t < 450 && ACT[el.dataset.dbl]) { lastClick = { key: '', t: 0 }; e.preventDefault(); ACT[el.dataset.dbl](el, e); return; }
  lastClick = { key, t: now };
  const fn = ACT[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el, e); }
});
document.addEventListener('change', e => {
  const el = e.target.closest('[data-on]');
  if (el && ON[el.dataset.on]) ON[el.dataset.on](el, e);
});
document.addEventListener('input', e => {
  const el = e.target.closest('[data-live]');
  if (el && ON[el.dataset.live]) ON[el.dataset.live](el, e);
});
// ---------- pill inputs: a list of values as pills, each editable in place, plus a box that adds more ----------
// o: { vals, act, from, edit, list, attrs, placeholder, id }. ACT names used: <act>Add, <act>Rm, <act>Edit,
// <act>Set, <act>Cancel. data-k is the index in the full list (vals start at index `from`); edit is that index or -1.
const pillHint = list => list
  ? 'Type to search, click a suggestion to add it. Enter adds what you typed. Click a pill to edit it, × removes it.'
  : 'Type a name and press Enter to add it (commas add several). Click a pill to edit it, × removes it.';
function pills(o) {
  const a = o.act, at = o.attrs || '', from = o.from || 0, ls = o.list ? ` list="${o.list}"` : '';
  const one = (v, n) => { const k = n + from;
    return k === o.edit
      ? `<input class="input vadd vedit" value="${esc(v)}"${ls} data-pick data-enter="${a}Set" data-esc="${a}Cancel" data-blur="${a}Set" data-k="${k}"${at}>`
      : `<span class="vchip"><span class="vtxt" role="button" tabindex="0" title="Click to edit" data-act="${a}Edit" data-k="${k}"${at}>${esc(v)}</span><button title="Remove" data-act="${a}Rm" data-k="${k}"${at}>×</button></span>`; };
  return `<div class="vals">${o.vals.map(one).join('')}<input class="input vadd"${o.id ? ` id="${o.id}"` : ''} placeholder="${esc(o.placeholder || '+ add')}"${ls} data-pick data-enter="${a}Add"${at}>
    <p class="vhint">${pillHint(o.list)}</p></div>`;
}
// Put the cursor back after a re-render: in the box being edited, or in the add box that matches `sel`.
function pillFocus(sel) { setTimeout(() => { const el = document.querySelector('.vedit') || (sel && document.querySelector(sel)); if (el) { el.focus(); if (el.classList.contains('vedit')) el.select(); } }, 0); }
// Picking a suggestion from the list adds it right away; typing still needs Enter.
document.addEventListener('input', e => {
  const el = e.target;
  if (!el.matches || !el.matches('input[data-pick][list]') || (e.inputType && e.inputType !== 'insertReplacementText')) return;
  const dl = document.getElementById(el.getAttribute('list'));
  if (!dl || ![...dl.options].some(o => o.value === el.value)) return;
  const fn = ACT[el.dataset.enter]; if (fn) fn(el, e);
});
document.addEventListener('focusout', e => {
  const el = e.target;
  if (el.matches && el.matches('[data-blur]') && el.isConnected && ACT[el.dataset.blur]) ACT[el.dataset.blur](el, e);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && e.target.matches && e.target.matches('[data-esc]') && ACT[e.target.dataset.esc]) { e.preventDefault(); e.stopImmediatePropagation(); ACT[e.target.dataset.esc](e.target, e); return; }
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 's') { e.preventDefault(); save(); }
  if ((e.ctrlKey || e.metaKey) && k === 'z' && !/TEXTAREA|INPUT/.test(document.activeElement.tagName)) { e.preventDefault(); undo(); }
  if (e.key === 'Enter' && e.target.matches('[data-enter]')) { const fn = ACT[e.target.dataset.enter]; if (fn) { e.preventDefault(); fn(e.target, e); } }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role=button][data-act]')) { e.preventDefault(); e.target.click(); }
});
Object.assign(ACT, {
  go: el => go(el.dataset.view),
  undo, save,
  duplicate: async () => {
    if (!S.file) return;
    const r = await ask('Duplicate filter', [{ id: 'name', label: 'Name of the copy', value: S.file.name + ' copy' }], 'Duplicate'); if (!r) return;
    const text = S.text, g = S.file.game;
    S.saved = S.text;
    await createFilter(g, r.name, text, 'Copied from ' + S.file.name, S.view === 'library' ? 'looks' : S.view);
  }
});
api.onFolderChanged(async g => {
  await loadList(g);
  if (S.file && S.file.game === g) {
    const f = S.lists[g].files.find(x => x.path === S.file.path);
    if (f && f.mtime > (S.mtime || 0) + 1500 && S.text === S.saved) {
      const t = await run(() => api.read(f.path));
      if (t != null && t !== S.text) { S.text = S.saved = t; S.undo = []; S.mtime = f.mtime; reparse(); toast('Reloaded: the file changed on disk.'); }
    }
  }
  render();
});
window.addEventListener('beforeunload', e => { if (S.file && S.text !== S.saved) { e.preventDefault(); e.returnValue = ''; } });
setInterval(() => { if (S.file && S.text === S.saved && document.querySelector('.railfoot')) document.querySelector('.railfoot').innerHTML = `<span class="pill acc" style="margin-bottom:8px" title="Vibe coded and under development. Not stable yet. History keeps your last 20 versions.">Early build</span><br>Saved ${ago(S.savedAt)} · backup kept<br>After saving, press reload next to Item Filter in game.`; }, 30000);

async function start() {
  S.settings = await run(() => api.settings()) || S.settings;
  S.game = S.settings.game || 2;
  await loadLists();
  if (!S.lists[S.game].exists && S.lists[S.game === 2 ? 1 : 2].exists) S.game = S.game === 2 ? 1 : 2;
  S.view = S.settings.welcomed ? 'library' : 'welcome';
  render();
}

window.App = { S, SCREENS, ACT, ON, F, K, api, $, esc, icon, toast, run, busy, ask, ago, when, plural, headInfo, strictName, sampleOf, sampleOfBlock, lookOf,
  loadList, loadLists, summary, thumb, topLooks, openFile, closeFile, setText, undo, save, createFilter, render, go, gameOfPath, reparse, pills, pillFocus };
window.addEventListener('DOMContentLoaded', start);
})();
