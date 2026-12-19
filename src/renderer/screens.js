/* global App, UI, Themes */
// Welcome, Library and New filter.
(() => {
const { S, SCREENS, ACT, ON, F, api, esc, icon, toast, run, busy, ask, ago, plural, headInfo, strictName } = App;

// ---------- welcome ----------
const DEMO = [
  { x: 52, y: 44, text: 'Divine Orb', kind: 'divine', scale: 0.62, art: 34, beamH: 260, style: { font: 45, text: [255, 0, 0, 255], border: [255, 0, 0, 255], bg: [255, 255, 255, 255], effect: { color: 'Red' }, icon: { size: 0, color: 'Red', shape: 'Star' } } },
  { x: 26, y: 62, text: 'Exalted Orb', kind: 'exalted', scale: 0.55, art: 30, beamH: 200, style: { font: 42, text: [255, 255, 255, 255], border: [255, 255, 255, 255], bg: [213, 92, 39, 255], effect: { color: 'Orange' }, icon: { size: 1, color: 'Orange', shape: 'Circle' } } },
  { x: 74, y: 59, text: 'Waystone (Tier 15)', kind: 'waystone', scale: 0.5, art: 30, beamH: 160, style: { font: 40, text: [0, 0, 0, 255], border: [0, 0, 0, 255], bg: [235, 235, 235, 255], effect: { color: 'White' }, icon: { size: 1, color: 'White', shape: 'Square' } } },
  { x: 42, y: 83, text: "Ventor's Gamble", kind: 'ring', scale: 0.48, art: 26, style: { font: 38, text: [175, 96, 37, 255], border: [175, 96, 37, 255], bg: [30, 20, 10, 240], icon: { size: 1, color: 'Brown', shape: 'Star' } } },
  { x: 66, y: 86, text: 'Uncut Skill Gem (Level 19)', kind: 'gem', scale: 0.46, art: 26, style: { font: 36, text: [20, 240, 240, 255], border: [20, 240, 240, 255], bg: [6, 40, 40, 240] } },
  { x: 22, y: 30, text: 'Ornate Gauntlets', kind: 'gloves', scale: 0.32, art: 18, dim: true, style: { font: 22, text: [140, 140, 160, 200], bg: [0, 0, 0, 160] } },
  { x: 82, y: 26, text: 'Scroll of Wisdom', kind: 'scroll', scale: 0.32, art: 18, dim: true, style: { font: 22, text: [170, 158, 130, 200], bg: [0, 0, 0, 160] } }
];
SCREENS.welcome = {
  bare: true,
  render() {
    const card = g => {
      const l = S.lists[g], dir = S.folders[g];
      return `<div class="card foldercard"><span class="gi${g === 1 ? ' one' : ''}">${g === 2 ? 'II' : 'I'}</span><div class="grow"><b>Path of Exile ${g === 2 ? '2' : '1'}</b>
        <div class="path" title="${esc(dir || '')}">${esc(dir || 'Not found yet. Choose the folder.')}</div>
        <div class="small" style="color:${l && l.exists ? 'var(--green)' : 'var(--mute)'}">${l && l.exists ? '✓ ' + plural(l.files.filter(f => !f.online).length, 'filter') + ' found' + (l.files.some(f => f.online) ? ` · ${l.files.filter(f => f.online).length} synced from your pathofexile.com account` : '') : 'No filters folder yet'}</div></div>
        <button class="btn" data-act="pickFolder" data-game="${g}">${icon('folder', 16)}${dir ? 'Change' : 'Choose'}</button></div>`;
    };
    return `<div class="welcome"><div class="l">
      <div class="row" style="color:var(--acc);font-weight:700">${UI.logo(30)} Filter Manager</div>
      <h1>See your loot the way you want it.</h1>
      <p class="mute" style="font-size:15px;max-width:460px">Every loot filter you have for Path of Exile 1 and 2, in one place. Change colours, sizes, sounds and beams by clicking, and see the result on the ground before you load the game.</p>
      ${card(1)}${card(2)}
      <p class="small mute" style="max-width:460px"><span class="pill acc">Early build</span> Heads up: this app was vibe coded with an AI assistant and is still growing, so expect a few rough edges. Your last 20 versions of every filter stay in History, so you can always go back.</p>
      <div class="row"><button class="btn pri" data-act="welcomeDone" style="min-height:42px;padding:0 20px">Open my filters</button><span class="faint small">Nothing outside these two folders is touched. Every save keeps a backup.</span></div>
    </div><div class="r">${UI.scene(DEMO, { h: '100%', extra: '<div style="position:absolute;left:18px;bottom:14px" class="faint small">Example drops, drawn for this app</div>' }).replace('height:100%px', 'height:100%')}</div></div>`;
  }
};
ACT.pickFolder = async el => {
  const g = Number(el.dataset.game);
  S.folders = await run(() => api.pickFolder(g)) || S.folders;
  await App.loadList(g);
  S.cache.clear();
  App.render();
};
ACT.welcomeDone = async () => {
  await run(() => api.setSettings({ welcomed: true }));
  S.settings.welcomed = true;
  App.go('library');
};

// ---------- library ----------
let loading = false;
async function loadSummaries() {
  if (loading) return;
  loading = true;
  try {
    const l = S.lists[S.game];
    for (const f of (l && l.files) || []) {
      const c = S.cache.get(f.path);
      if (c && c.mtime === f.mtime) continue;
      await App.summary(f);
      if (S.view === 'library') App.render();
    }
  } finally { loading = false; }
}
function fileCard(f, l) {
  const info = S.cache.get(f.path), h = headInfo(f.head);
  const active = l.active === f.name;
  const src = f.online ? 'Synced from pathofexile.com' : h.who ? (h.who === 'Made here' ? 'Made here' : `${h.who}${h.version ? ' v' + h.version : ''}`) : 'Your file';
  const pills = [];
  if (strictName(h.type)) pills.push(`<span class="pill">${strictName(h.type)}</span>`);
  if (active) pills.push('<span class="pill ok"><span class="dot"></span>Active in game</span>');
  if (f.online) pills.push('<span class="pill teal">Synced · read-only</span>');
  if (info && info.problems) pills.push(`<span class="pill bad">${plural(info.problems, 'problem')}</span>`);
  return `<div class="card fcard${S.libSel === f.path ? ' on' : ''}" role="button" tabindex="0" data-act="libSel" data-dbl="libOpen" data-path="${esc(f.path)}">
    ${App.thumb(info)}
    <div class="nm" title="${esc(f.name)}">${esc(f.name)}</div>
    <div class="ds">${esc(src)} · edited ${ago(f.mtime)}</div>
    <div class="row wrap">${pills.join('')}</div></div>`;
}
SCREENS.library = {
  noSave: true,
  title: () => `Your PoE ${S.game} filters`,
  sub: () => { const l = S.lists[S.game]; return l && l.exists ? `${plural(l.files.length, 'filter')} in ${esc(l.dir)}` : 'No folder chosen yet'; },
  actions: () => {
    const n = g => (S.lists[g] && S.lists[g].files.length) || 0;
    return `<div class="seg" role="tablist" aria-label="Game">${[1, 2].map(g => `<button role="tab" aria-selected="${S.game === g}" class="${S.game === g ? 'on' : ''}" data-act="libGame" data-game="${g}">PoE ${g} · ${n(g)}</button>`).join('')}</div>
      <button class="btn" data-act="openFolder">${icon('folder', 16)}Open folder</button>
      <button class="btn" data-act="pickFolder" data-game="${S.game}">Change folder</button>
      <button class="btn pri" data-act="newFilter"${S.lists[S.game] && S.lists[S.game].exists ? '' : ' disabled'}>${icon('plus', 16)}New filter</button>`;
  },
  render() {
    const l = S.lists[S.game];
    if (!l || !l.exists) {
      return `<div class="card pad" style="max-width:640px"><h2>Choose your Path of Exile ${S.game === 2 ? '2 ' : ''}folder</h2>
        <p class="mute" style="margin:8px 0 14px">It's usually Documents\\My Games\\Path of Exile${S.game === 2 ? ' 2' : ''}. The game reads filters straight from there.</p>
        <button class="btn pri" data-act="pickFolder" data-game="${S.game}">${icon('folder', 16)}Choose folder</button></div>`;
    }
    const mine = l.files.filter(f => !f.online), synced = l.files.filter(f => f.online);
    if (!S.libSel || !l.files.some(f => f.path === S.libSel)) S.libSel = (l.files.find(f => f.name === l.active) || mine[0] || synced[0] || {}).path || null;
    const sel = l.files.find(f => f.path === S.libSel);
    let strip = '';
    if (sel) {
      const info = S.cache.get(sel.path), h = headInfo(sel.head);
      const st = (v, k) => `<div class="stat"><span>${k}</span><b>${info ? v : '…'}</b></div>`;
      strip = `<div class="card selstrip"><div class="grow stack" style="gap:6px"><span class="faint small">Selected</span><h2 style="font-size:19px">${esc(sel.name)}</h2>
          <div class="mute small">${esc([sel.online ? 'Synced from pathofexile.com' : h.who && h.who !== 'Made here' ? 'From ' + h.who : 'Your file', strictName(h.type), 'edited ' + ago(sel.mtime)].filter(Boolean).join(' · '))}</div>
          <div class="row" style="margin-top:6px"><button class="btn pri" data-act="libOpen" data-path="${esc(sel.path)}">${icon('edit', 16)}${sel.online ? 'Look inside' : 'Edit this filter'}</button>
          <button class="btn icon" title="Duplicate" data-act="libDup" data-path="${esc(sel.path)}">${icon('copy', 16)}</button>
          <button class="btn icon" title="History" data-act="libHistory" data-path="${esc(sel.path)}"${sel.online ? ' disabled' : ''}>${icon('history', 16)}</button>
          <button class="btn icon" title="Rename" data-act="libRename" data-path="${esc(sel.path)}"${sel.online ? ' disabled' : ''}>${icon('rename', 16)}</button>
          <button class="btn icon danger" title="Move to the Recycle Bin" data-act="libTrash" data-path="${esc(sel.path)}"${sel.online ? ' disabled' : ''}>${icon('trash', 16)}</button></div></div>
        ${st(info && info.blocks, 'Rules')}${st(info && info.looks, 'Looks')}${st(info && info.hidden, 'Hidden rules')}${st(info && `<span style="color:${info.problems ? 'var(--red)' : 'var(--green)'}">${info.problems}</span>`, 'Problems')}</div>`;
    }
    return `${strip}
      <div class="sechead"><h2>Mine</h2><span class="faint small">Double-click a filter to open it.</span></div>
      <div class="fgrid">${mine.map(f => fileCard(f, l)).join('')}
        <button class="card newcard" data-act="newFilter"><div><div class="plus">${icon('plus', 20)}</div><b style="color:var(--acc)">New filter</b><div class="small" style="margin-top:4px">Start from NeverSink, a file, a copy, or nothing</div></div></button></div>
      ${synced.length ? `<div class="sechead"><h2>Synced from pathofexile.com</h2><span class="faint small">Read-only in the game's folder. Duplicate one to make it yours.</span></div><div class="fgrid">${synced.map(f => fileCard(f, l)).join('')}</div>` : ''}`;
  },
  after() { loadSummaries(); }
};
const fileByPath = p => [1, 2].flatMap(g => (S.lists[g] && S.lists[g].files) || []).find(f => f.path === p);
Object.assign(ACT, {
  libGame: async el => { S.game = Number(el.dataset.game); run(() => api.setSettings({ game: S.game })); App.render(); },
  libSel: el => { S.libSel = el.dataset.path; App.render(); },
  libOpen: el => App.openFile(el.dataset.path, 'looks'),
  libHistory: el => App.openFile(el.dataset.path, 'history'),
  openFolder: () => run(() => api.openFolder(S.game)),
  libDup: async el => {
    const f = fileByPath(el.dataset.path); if (!f) return;
    const r = await ask('Duplicate filter', [{ id: 'name', label: 'Name of the copy', value: f.name + ' copy' }], 'Duplicate'); if (!r) return;
    const text = await run(() => api.read(f.path)); if (text == null) return;
    const p = await run(() => api.create(App.gameOfPath(f.path), r.name, text, 'Copied from ' + f.name)); if (!p) return;
    await App.loadList(S.game); S.libSel = p; App.render(); toast('Copied.');
  },
  libRename: async el => {
    const f = fileByPath(el.dataset.path); if (!f) return;
    if (S.file && S.file.path === f.path && await App.closeFile() === false) return;
    const r = await ask('Rename filter', [{ id: 'name', label: 'New name', value: f.name }, { type: 'text', label: 'If this filter is the one chosen in game, pick it again there after renaming.' }], 'Rename'); if (!r) return;
    const p = await run(() => api.rename(f.path, r.name)); if (!p) return;
    S.cache.delete(f.path); await App.loadList(S.game); S.libSel = p; App.render();
  },
  libTrash: async el => {
    const f = fileByPath(el.dataset.path); if (!f) return;
    const r = await ask('Delete filter', [{ type: 'text', label: `Move "${f.name}" to the Recycle Bin? Its history is kept, so you can bring it back from there too.` }], 'Delete'); if (!r) return;
    if (S.file && S.file.path === f.path) { S.saved = S.text; await App.closeFile(); }
    const ok = await run(() => api.trash(f.path)); if (!ok) return;
    S.cache.delete(f.path); S.libSel = null; await App.loadList(S.game); App.render(); toast('Moved to the Recycle Bin.');
  },
  newFilter: () => { S.ui.nf = S.ui.nf || { from: 'neversink', strict: '2-SEMI-STRICT', theme: 'none', name: '' }; App.go('new'); }
});

// ---------- new filter ----------
const STRICT = [['0-SOFT', 'Soft', 100, 'Shows almost everything. Good for the campaign.'], ['1-REGULAR', 'Regular', 88, 'Hides the worst gear. Good for the campaign and early maps.'],
  ['2-SEMI-STRICT', 'Semi-strict', 70, 'Hides cheap gear and the lowest currency. Early maps.'], ['3-STRICT', 'Strict', 52, 'Hides most gear that is not worth picking up. Mid maps.'],
  ['4-VERY-STRICT', 'Very strict', 36, 'Late maps. Only good bases and better currency.'], ['5-UBER-STRICT', 'Uber', 20, 'Very late maps. Mostly currency and top items.'],
  ['6-UBER-PLUS-STRICT', 'Uber+', 9, 'Only the most valuable drops show.']];
const STARTER = g => `# Filter made with PoE Filter Manager for Path of Exile ${g}
# Rules run top to bottom; the first rule that matches an item decides its look.

Show # $type->currency $tier->top !currency_top
\tClass == "Stackable Currency"
\tBaseType == "Divine Orb" "Mirror of Kalandra"${g === 2 ? ' "Perfect Jeweller\'s Orb"' : ''}
\tSetFontSize 45
\tSetTextColor 255 0 0 255
\tSetBorderColor 255 0 0 255
\tSetBackgroundColor 255 255 255 255
\tPlayAlertSound 6 300
\tPlayEffect Red
\tMinimapIcon 0 Red Star

Show # $type->currency $tier->rest !currency_rest
\tClass == "Stackable Currency"
\tSetFontSize 40
\tSetTextColor 190 178 135 255
\tSetBorderColor 190 178 135 255
\tSetBackgroundColor 0 0 0 255
\tPlayAlertSound 2 150
\tMinimapIcon 2 White Circle

Show # $type->uniques $tier->all !uniques_all
\tRarity Unique
\tSetFontSize 40
\tSetTextColor 175 96 37 255
\tSetBorderColor 175 96 37 255
\tSetBackgroundColor 20 10 0 255
\tPlayEffect Brown
\tMinimapIcon 1 Brown Star

Show # $type->rares $tier->all !rares_all
\tRarity Rare
\tSetFontSize 35
\tSetTextColor 255 255 119 255

Show # $type->other $tier->all !other_all
`;
async function loadThemes() { if (!S.themes) S.themes = await run(() => api.themes()) || []; return S.themes; }
App.loadThemes = loadThemes;
function themeChoices() {
  return Themes.BUILT_IN.map(t => ({ id: t.id, name: t.id === 'none' ? 'As it comes' : t.name, by: t.by })).concat((S.themes || []).map((t, i) => ({ id: 'saved:' + i, name: t.name, by: 'Saved ' + App.ago(t.time) })));
}
App.themeChoices = themeChoices;
// Draws a theme on three sample labels, so cards can show what it does.
const SAMPLE_LOOKS = [
  { text: 'Divine Orb', key: 'top', style: { font: 45, text: [255, 0, 0, 255], border: [255, 0, 0, 255], bg: [255, 255, 255, 255], effect: { color: 'Red' }, sound: { id: 6, volume: 300 } } },
  { text: 'Exalted Orb', key: 'mid', style: { font: 42, text: [255, 255, 255, 255], border: [255, 255, 255, 255], bg: [213, 92, 39, 255], effect: { color: 'Orange' }, sound: { id: 1, volume: 200 } } },
  { text: 'Transmutation', key: 'low', style: { font: 32, text: [200, 200, 200, 255], border: [90, 90, 90, 255], bg: [0, 0, 0, 230] } }
];
function themePreview(id, h = 92) {
  let looks = SAMPLE_LOOKS.map(s => Object.assign({}, s.style));
  if (id.startsWith('saved:')) {
    const t = (S.themes || [])[Number(id.slice(6))];
    const st = t && t.sample;
    if (st) looks = st;
  } else {
    const t = Themes.BUILT_IN.find(x => x.id === id);
    if (t) looks = looks.map(s => Object.assign({}, s, Themes.pick(t.apply(s))));
  }
  const pos = [[32, 42], [66, 64], [46, 92]];
  return UI.scene(looks.slice(0, 3).map((s, i) => ({ x: pos[i][0], y: pos[i][1], style: s, text: SAMPLE_LOOKS[i].text, kind: 'none', art: 0, scale: 0.3, beamH: 70, noIcon: true })), { h, cls: 'mini' });
}
App.themePreview = themePreview;
async function applyThemeTo(text, themeId, opts) {
  if (!themeId || themeId === 'none') return text;
  const model = F.parse(text), groups = F.groups(model, 'look');
  const theme = themeId.startsWith('saved:') ? (S.themes || [])[Number(themeId.slice(6))] : themeId;
  if (!theme) return text;
  return F.applyStyles(model, Themes.plan(groups, theme, opts));
}
App.applyThemeTo = applyThemeTo;

SCREENS.new = {
  noSave: true,
  title: () => `Start a new PoE ${S.game} filter`,
  sub: () => 'Three choices, all changeable later.',
  actions: () => '<button class="btn" data-act="go" data-view="library">Cancel</button>',
  render() {
    const n = S.ui.nf, l = S.lists[S.game];
    const mine = l.files.filter(f => !f.online);
    const ch = (id, title, desc, art) => `<button class="choice${n.from === id ? ' on' : ''}" data-act="nfFrom" data-from="${id}"><div class="row">${art}${id === 'neversink' ? '<span class="pill acc" style="margin-left:auto">Recommended</span>' : ''}</div><b>${title}</b><span>${desc}</span></button>`;
    const strict = n.from === 'neversink' ? `<div class="step"><span class="n">2</span><h2>How much do you want to see?</h2></div>
      <div class="strict">${STRICT.map(([id, name, pct]) => `<button class="choice${n.strict === id ? ' on' : ''}" data-act="nfStrict" data-strict="${id}"><div class="bx"><div class="bar" style="height:${Math.max(6, pct / 2)}px"></div></div><b style="font-size:13px">${name}</b><span>${pct}% shown</span></button>`).join('')}</div>
      <p class="mute small" style="margin-top:8px">${STRICT.find(s => s[0] === n.strict)[3]} The percentages are rough.</p>` : '';
    const src = n.from === 'file' ? `<div class="row" style="margin-top:10px"><button class="btn" data-act="nfPickFile">${icon('upload', 16)}Choose a .filter file</button><span class="mute small">${n.imported ? esc(n.imported.name) + ' · ' + plural(F.parse(n.imported.text).blocks.length, 'rule') : 'Nothing chosen yet'}</span></div>`
      : n.from === 'copy' ? `<div class="row" style="margin-top:10px"><select class="input" data-on="nfCopy" style="min-width:320px">${mine.map(f => `<option value="${esc(f.path)}"${n.copy === f.path ? ' selected' : ''}>${esc(f.name)}</option>`).join('')}</select></div>` : '';
    const stepN = n.from === 'neversink' ? 3 : 2;
    const themes = themeChoices();
    return `<div style="max-width:1100px">
      <div class="step"><span class="n">1</span><h2>Start from</h2></div>
      <div class="choices">${ch('neversink', "NeverSink's filter", 'The filter most players use. Downloaded fresh from NeverSink\'s GitHub; we make a copy so updates never wipe your changes.', UI.art('divine', 28))}
        ${ch('file', 'A filter file', 'A .filter you downloaded, for example from FilterBlade.', UI.art('scroll', 28))}
        ${ch('copy', 'Copy one of mine', mine.length ? `Start from "${esc((mine[0] || {}).name)}" or any other filter in the list.` : 'You have no filters to copy yet.', UI.art('mirror', 28))}
        ${ch('blank', 'Simple start', 'Four rules: top currency, other currency, uniques and rares. Build it up yourself.', UI.art('orb', 28))}</div>
      ${src}${strict}
      <div class="step"><span class="n">${stepN}</span><h2>Pick a look</h2></div>
      <div class="tgrid" style="margin-top:0">${themes.map(t => `<button class="tcard${n.theme === t.id ? ' on' : ''}" data-act="nfTheme" data-theme="${esc(t.id)}">${themePreview(t.id, 86)}<b>${esc(t.name)}</b><span>${esc(t.by)}</span></button>`).join('')}</div>
      <div class="card pad row" style="margin-top:22px;gap:14px"><label class="grow stack" style="gap:6px"><span class="lbl">Name in the game's list</span><input class="input" id="nfName" data-live="nfName" data-enter="nfCreate" value="${esc(n.name || defaultName())}"></label>
        <button class="btn pri" data-act="nfCreate" style="align-self:flex-end;min-height:40px">Create filter</button></div></div>`;
  },
  after() { loadThemes().then(t => { if (t.length && !S.ui.nfThemesShown) { S.ui.nfThemesShown = true; App.render(); } }); }
};
function defaultName() {
  const n = S.ui.nf;
  if (n.from === 'neversink') return `NeverSink ${(STRICT.find(s => s[0] === n.strict) || [])[1]} - mine`;
  if (n.from === 'file' && n.imported) return n.imported.name + ' - mine';
  if (n.from === 'copy') { const f = fileByPath(n.copy); return f ? f.name + ' copy' : 'My filter'; }
  return 'My filter';
}
Object.assign(ACT, {
  nfFrom: el => { S.ui.nf.from = el.dataset.from; S.ui.nf.name = ''; if (el.dataset.from === 'copy' && !S.ui.nf.copy) { const m = S.lists[S.game].files.find(f => !f.online); S.ui.nf.copy = m && m.path; } App.render(); },
  nfStrict: el => { S.ui.nf.strict = el.dataset.strict; S.ui.nf.name = ''; App.render(); },
  nfTheme: el => { S.ui.nf.theme = el.dataset.theme; App.render(); },
  nfPickFile: async () => { const r = await run(() => api.importFile()); if (r) { S.ui.nf.imported = r; S.ui.nf.name = ''; App.render(); } },
  nfCreate: async () => {
    const n = S.ui.nf, g = S.game;
    const name = (document.getElementById('nfName').value || '').trim() || defaultName();
    let text, note;
    if (n.from === 'neversink') {
      text = await busy("Downloading NeverSink's filter…", () => api.neversink(g, n.strict));
      note = `Copied from NeverSink ${(STRICT.find(s => s[0] === n.strict) || [])[1]}`;
    } else if (n.from === 'file') {
      if (!n.imported) return toast('Choose a file first.', true);
      text = n.imported.text; note = 'Copied from ' + n.imported.name;
    } else if (n.from === 'copy') {
      if (!n.copy) return toast('You have no filter to copy.', true);
      text = await run(() => api.read(n.copy)); note = 'Copied from ' + (fileByPath(n.copy) || {}).name;
    } else { text = STARTER(g); note = 'Simple start'; }
    if (text == null) return;
    if (n.theme && n.theme !== 'none') {
      text = await applyThemeTo(text, n.theme, {});
      note += ` with the "${(themeChoices().find(t => t.id === n.theme) || {}).name}" look`;
    }
    S.ui.nf = null;
    await App.createFilter(g, name, text, note, 'looks');
  }
});
Object.assign(ON, {
  nfCopy: el => { S.ui.nf.copy = el.value; S.ui.nf.name = ''; App.render(); },
  nfName: el => { S.ui.nf.name = el.value; }
});
})();
