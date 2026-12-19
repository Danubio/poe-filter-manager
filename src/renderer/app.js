/* global FilterLib, Keywords */
(() => {
const F = FilterLib, K = Keywords, api = window.api;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NAMED = { Red: '#ff4b3e', Green: '#55d655', Blue: '#4d8dff', Brown: '#a0703c', White: '#f2f2f2', Yellow: '#ffe14d', Cyan: '#3fe0e0', Grey: '#9a9a9a', Orange: '#ff9a2e', Pink: '#ff7ad1', Purple: '#b46bff' };

const S = {
  game: Number(localStorage.getItem('game')) || 1,
  folders: {}, files: [], file: null, text: '', saved: '', model: null,
  undo: [], tab: 'looks', sel: null, selMode: 'look', mtime: 0
};

// ---------- small ui helpers ----------
let toastT;
function toast(msg, err) { const t = $('toast'); t.textContent = msg; t.className = 'show' + (err ? ' err' : ''); clearTimeout(toastT); toastT = setTimeout(() => t.className = '', 2600); }
async function run(fn) { try { return await fn(); } catch (e) { toast(e.message || String(e), true); } }
function ask(title, fields) {
  return new Promise(resolve => {
    $('mtitle').textContent = title;
    $('mbody').innerHTML = fields.map(f => f.type === 'select'
      ? `<label>${esc(f.label)}<select id="m-${f.id}">${f.options.map(o => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('')}</select></label>`
      : f.type === 'text' ? `<p class="mute">${esc(f.label)}</p>`
      : `<label>${esc(f.label)}<input id="m-${f.id}" value="${esc(f.value || '')}"></label>`).join('');
    $('modal').hidden = false;
    const first = $('mbody').querySelector('input,select'); if (first) { first.focus(); first.select?.(); }
    const done = ok => { $('modal').hidden = true; $('mform').onsubmit = null; $('mcancel').onclick = null;
      resolve(ok ? Object.fromEntries(fields.filter(f => f.id).map(f => [f.id, $('m-' + f.id).value])) : null); };
    $('mform').onsubmit = e => { e.preventDefault(); done(true); };
    $('mcancel').onclick = () => done(false);
  });
}
const rgba = c => c ? `rgba(${c[0]},${c[1]},${c[2]},${c[3] == null ? 1 : (c[3] / 255).toFixed(2)})` : null;
const hex = c => '#' + (c || [0, 0, 0]).slice(0, 3).map(v => Number(v).toString(16).padStart(2, '0')).join('');
const fromHex = (h, a) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), a];
const fmtSize = b => b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.round(b / 1024) + ' KB';
const ago = t => { const d = (Date.now() - t) / 1000; return d < 90 ? 'just now' : d < 5400 ? Math.round(d / 60) + ' min ago' : d < 129600 ? Math.round(d / 3600) + ' h ago' : new Date(t).toLocaleDateString(); };

// ---------- drawing a label ----------
function iconSVG(icon, px = 18) {
  if (!icon || icon === 'off') return '';
  const c = NAMED[icon.color] || '#fff', s = icon.shape;
  const P = {
    Circle: '<circle cx="10" cy="10" r="7"/>', Diamond: '<path d="M10 2 18 10 10 18 2 10Z"/>',
    Hexagon: '<path d="M10 2 17 6v8l-7 4-7-4V6Z"/>', Square: '<rect x="3.5" y="3.5" width="13" height="13"/>',
    Star: '<path d="m10 2 2.4 5.2 5.6.6-4.2 3.8 1.2 5.6L10 14.4 5 17.2l1.2-5.6L2 7.8l5.6-.6Z"/>', Triangle: '<path d="M10 2.5 18 17H2Z"/>',
    Cross: '<path d="M7.5 2h5v5.5H18v5h-5.5V18h-5v-5.5H2v-5h5.5Z"/>', Moon: '<path d="M13 2.5a7.5 7.5 0 1 0 4.5 12.8A6.5 6.5 0 0 1 13 2.5Z"/>',
    Raindrop: '<path d="M10 2c3 4.5 6 7.6 6 10.4a6 6 0 0 1-12 0C4 9.6 7 6.5 10 2Z"/>', Kite: '<path d="M10 2 16 8 10 18 4 8Z"/>',
    Pentagon: '<path d="M10 2 18 8l-3 9.5H5L2 8Z"/>', UpsideDownHouse: '<path d="M3 3h14v8l-7 7-7-7Z"/>'
  };
  const sz = [px * 1.25, px, px * 0.75][icon.size] || px;
  return `<svg width="${sz}" height="${sz}" viewBox="0 0 20 20" fill="${c}" stroke="#000" stroke-width="1" aria-label="${esc(icon.color + ' ' + s)}">${P[s] || P.Circle}</svg>`;
}
function labelHTML(style, text, scale = 0.6) {
  const st = style || {};
  const font = st.font || 32;
  const css = [
    `font-size:${Math.max(9, Math.round(font * scale))}px`,
    `color:${rgba(st.text) || 'rgb(200,200,200)'}`,
    `background:${rgba(st.bg) || 'rgba(0,0,0,.94)'}`,
    `border-color:${rgba(st.border) || 'transparent'}`
  ].join(';');
  const hidden = st.visibility === 'Hide';
  return `<span class="label${hidden ? ' hidden' : ''}" style="${css}">${esc(text)}</span>`;
}
function stageHTML(style, text, big) {
  const st = style || {};
  const beam = st.effect && st.effect !== 'off' ? `<span class="beam${st.effect.temp ? ' temp' : ''}" style="background:linear-gradient(to top,${NAMED[st.effect.color] || '#fff'},transparent)"></span>` : '';
  const chips = [];
  if (st.sound && st.sound !== 'None') chips.push(`♪ ${st.sound.id}${st.sound.positional ? ' 3D' : ''}`);
  if (st.custom) chips.push('♪ ' + st.custom.file.replace(/^.*[\\/]/, ''));
  return `<div class="stage${big ? ' big' : ''}">${beam}${labelHTML(st, text, big ? 0.75 : 0.5)}<span class="icons">${iconSVG(st.icon, big ? 22 : 16)}${chips.map(c => `<span class="chip">${esc(c)}</span>`).join('')}</span></div>`;
}

// ---------- library ----------
function setGame(g) {
  S.game = g; localStorage.setItem('game', g);
  for (const b of document.querySelectorAll('.games button')) b.setAttribute('aria-selected', String(Number(b.dataset.game) === g));
  $('classes').innerHTML = K.CLASSES[g].map(c => `<option value="${esc(c)}">`).join('');
  $('tierLab').firstChild.textContent = g === 2 ? 'Waystone tier' : 'Map tier';
  closeFile(true).then(ok => ok !== false && loadList());
}
async function loadList() {
  S.folders = await api.folders();
  const r = await run(() => api.list(S.game)) || { files: [] };
  S.files = r.files;
  const dir = S.folders[S.game];
  $('folder').textContent = dir ? dir : 'No folder chosen';
  $('folder').title = dir || '';
  renderList();
  if (!S.file) {
    $('empty').innerHTML = !dir || !r.exists
      ? `<h2>Choose your Path of Exile ${S.game === 2 ? '2 ' : ''}folder</h2><p>It's usually Documents\\My Games\\Path of Exile${S.game === 2 ? ' 2' : ''}. The game reads filters straight from there.</p><button class="pri" id="pick2">Choose folder</button>`
      : `<h2>${S.files.length ? 'Pick a filter on the left' : 'No filters here yet'}</h2><p>${S.files.length ? `${S.files.length} filters in this folder.` : 'Create one, or drop .filter files into the folder.'} After saving, press the reload button next to Item Filter in the game's options.</p><button class="pri" id="new2">New filter</button>`;
    $('empty').hidden = false; $('work').hidden = true; $('edit').hidden = true;
    $('pick2')?.addEventListener('click', pickFolder);
    $('new2')?.addEventListener('click', newFilter);
  }
}
function headInfo(f) {
  const v = (f.head.match(/VERSION:\s*(\S+)/) || [])[1], t = (f.head.match(/TYPE:\s*(\S+)/) || [])[1];
  const who = /NeverSink/i.test(f.head) ? 'NeverSink' : /FilterBlade/i.test(f.head) ? 'FilterBlade' : '';
  return [who, t, v && 'v' + v].filter(Boolean).join(' · ');
}
function renderList() {
  const q = $('q').value.toLowerCase();
  const list = S.files.filter(f => !q || f.name.toLowerCase().includes(q));
  const part = (arr, title) => arr.length ? (title ? `<div class="grp">${title}</div>` : '') + arr.map(f =>
    `<button class="file${S.file && S.file.path === f.path ? ' on' : ''}" data-path="${esc(f.path)}"><b>${esc(f.name)}</b><span>${esc(headInfo(f) || fmtSize(f.size))} · ${ago(f.mtime)}</span></button>`).join('') : '';
  $('files').innerHTML = part(list.filter(f => !f.online), '') + part(list.filter(f => f.online), 'Online (synced from pathofexile.com, read-only)') || `<p class="grp">${q ? 'No match.' : 'No filters.'}</p>`;
}
async function pickFolder() { S.folders = await run(() => api.pickFolder(S.game)) || S.folders; await closeFile(true); loadList(); }

async function closeFile(askSave) {
  if (askSave && S.file && S.text !== S.saved) {
    const r = await ask('Unsaved changes', [{ type: 'text', label: `Save changes to ${S.file.name} first?` }, { id: 'a', type: 'select', label: 'Changes', options: [{ value: 'save', label: 'Save them' }, { value: 'drop', label: 'Throw them away' }] }]);
    if (!r) return false;
    if (r.a === 'save') await save();
  }
  S.file = null; S.model = null; S.sel = null;
  return true;
}
async function openFile(path) {
  if (S.file && S.file.path === path) return;
  if (await closeFile(true) === false) return;
  const f = S.files.find(x => x.path === path); if (!f) return;
  const text = await run(() => api.read(path)); if (text == null) return;
  Object.assign(S, { file: f, text, saved: text, undo: [], sel: null, mtime: f.mtime });
  reparse(); $('empty').hidden = true; $('work').hidden = false; renderList(); renderAll();
}
function reparse() { S.model = F.parse(S.text); }
function setText(text, keepSel) {
  if (text === S.text) return;
  S.undo.push(S.text); if (S.undo.length > 80) S.undo.shift();
  S.text = text; reparse();
  if (!keepSel) S.sel = null;
  renderAll();
}

// ---------- header ----------
function renderHead() {
  const f = S.file, dirty = S.text !== S.saved;
  $('fname').textContent = f.name; $('fname').className = dirty ? 'dirty' : '';
  const b = S.model.blocks;
  $('fmeta').textContent = `${b.length} rules · ${b.filter(x => x.kind === 'Hide').length} hide${f.online ? ' · online copy, read-only' : ''}`;
  $('save').disabled = !dirty || f.online; $('undo').disabled = !S.undo.length;
  for (const id of ['ren', 'del']) $(id).disabled = f.online;
  const probs = F.validate(S.model, S.game, K);
  const p = $('problems');
  p.hidden = !probs.length;
  if (probs.length) {
    const kinds = [...new Set(probs.map(x => x.msg))];
    p.innerHTML = `<b>${probs.length} line${probs.length > 1 ? 's' : ''} the game may reject:</b> ${kinds.slice(0, 4).map(esc).join('; ')}${kinds.length > 4 ? '…' : ''}. See the Rules tab.`;
  }
}
function renderAll() {
  if (!S.model) return;
  renderHead();
  if (S.tab === 'looks') renderGroups('look');
  if (S.tab === 'tiers') renderGroups('tier');
  if (S.tab === 'check') renderCheck();
  if (S.tab === 'rules') renderRules();
  renderEditor();
}

// ---------- looks / tiers ----------
function sampleName(g) {
  const b = S.model.blocks[g.blocks[0]];
  const bt = b.items.find(i => i.keyword === 'BaseType');
  if (bt && bt.args[0]) return bt.args[0].v;
  const cls = b.items.find(i => i.keyword === 'Class');
  if (cls && cls.args[0]) return cls.args[0].v.replace(/s$/, '');
  return g.label;
}
function renderGroups(mode) {
  const box = $(mode === 'look' ? 'looks' : 'tiers');
  const q = $(mode === 'look' ? 'lq' : 'tq').value.toLowerCase();
  const showHidden = $('showHidden').checked || mode === 'tier';
  const gs = F.groups(S.model, mode).filter(g => (showHidden || g.kind !== 'Hide') &&
    (!q || (g.section + ' ' + g.label + ' ' + g.examples.join(' ')).toLowerCase().includes(q)));
  const by = new Map();
  for (const g of gs) { if (!by.has(g.section)) by.set(g.section, []); by.get(g.section).push(g); }
  S.groupCache = gs;
  box.innerHTML = gs.length ? [...by].map(([sec, arr]) => `<h3>${esc(sec)} <span class="mute">${arr.length}</span></h3><div class="looks">${arr.map(g =>
    `<div class="look${S.sel && S.sel.key === g.key ? ' on' : ''}" role="button" tabindex="0" data-key="${esc(g.key)}">${stageHTML(Object.assign({}, g.style, { visibility: g.kind }), sampleName(g))}<div class="meta"><b>${esc(g.label)}</b><span>${g.blocks.length} rule${g.blocks.length > 1 ? 's' : ''}${g.kind !== 'Show' ? ' · ' + g.kind : ''}</span></div></div>`).join('')}</div>`).join('')
    : '<p class="mute">Nothing matches.</p>';
}
function selectGroup(key, mode) {
  const g = (S.groupCache || []).find(x => x.key === key) || F.groups(S.model, mode).find(x => x.key === key);
  if (!g) return;
  S.sel = { key, mode, blocks: g.blocks.slice(), label: g.label, section: g.section };
  for (const el of document.querySelectorAll('.look')) el.classList.toggle('on', el.dataset.key === key);
  renderEditor();
}

// ---------- editor ----------
function currentGroup() {
  if (!S.sel) return null;
  // block indexes stay valid: style edits never add or remove blocks
  const blocks = S.sel.blocks.filter(i => S.model.blocks[i]);
  if (!blocks.length) return null;
  const first = S.model.blocks[blocks[0]];
  return { blocks, style: Object.assign(F.getStyle(first), { visibility: first.kind }), first };
}
function colorField(id, label, c, def) {
  const on = !!c, v = c || def;
  return `<div class="field"><span>${label}</span><div class="inline"><label class="inline"><input type="checkbox" id="${id}-on"${on ? ' checked' : ''}> set</label><input type="color" id="${id}" value="${hex(v)}"${on ? '' : ' disabled'}><input type="range" id="${id}-a" min="0" max="255" value="${v[3] == null ? 255 : v[3]}" title="Opacity"${on ? '' : ' disabled'} style="width:90px"></div></div>`;
}
const opts = (arr, cur) => arr.map(x => `<option${String(x) === String(cur) ? ' selected' : ''}>${esc(x)}</option>`).join('');
function renderEditor() {
  const ed = $('edit');
  const g = currentGroup();
  if (!g || !S.model) { ed.hidden = true; return; }
  ed.hidden = false;
  const s = g.style, ro = S.file.online;
  const iconOn = s.icon && s.icon !== 'off', effOn = s.effect && s.effect !== 'off', sndOn = s.sound && s.sound !== 'None';
  const ex = g.blocks.slice(0, 60).map(i => summaryOf(S.model.blocks[i])).filter(Boolean);
  ed.innerHTML = `
    <h2>${esc(S.sel.label)}</h2>
    <p class="note">${esc(S.sel.section)} · changes apply to ${g.blocks.length} rule${g.blocks.length > 1 ? 's' : ''}${ro ? ' · online copy, duplicate it to edit' : ''}</p>
    ${stageHTML(s, sampleName({ blocks: g.blocks, label: S.sel.label }), true)}
    <fieldset id="ef" ${ro ? 'disabled' : ''} style="border:0;padding:0;margin:0">
    <div class="field"><span>Show or hide</span><select id="e-vis">${opts(['Show', 'Hide', 'Minimal'], s.visibility)}</select></div>
    <div class="field"><span>Font size</span><div class="inline"><input type="range" id="e-font" min="1" max="45" value="${s.font || 32}" style="width:150px"><input type="number" id="e-fontn" min="1" max="45" value="${s.font || ''}" placeholder="default"></div></div>
    ${colorField('e-text', 'Text', s.text, [200, 200, 200, 255])}
    ${colorField('e-border', 'Border', s.border, [200, 200, 200, 255])}
    ${colorField('e-bg', 'Background', s.bg, [0, 0, 0, 240])}
    <h3>Sound</h3>
    <div class="field"><span>Alert sound</span><div class="inline"><select id="e-snd"><option value="">Not set</option><option value="None"${s.sound === 'None' ? ' selected' : ''}>Silent</option>${Array.from({ length: 16 }, (_, i) => `<option value="${i + 1}"${sndOn && s.sound.id === i + 1 ? ' selected' : ''}>Sound ${i + 1}</option>`).join('')}</select><input type="number" id="e-vol" min="0" max="300" value="${sndOn && s.sound.volume != null ? s.sound.volume : 300}" title="Volume 0–300"${sndOn ? '' : ' disabled'}></div></div>
    <div class="field"><span></span><label class="inline note"><input type="checkbox" id="e-pos"${sndOn && s.sound.positional ? ' checked' : ''}${sndOn ? '' : ' disabled'}> Play from the item's position</label></div>
    <div class="field"><span>Custom sound</span><div class="inline"><input id="e-cfile" value="${esc(s.custom ? s.custom.file : '')}" placeholder="none" style="width:130px"><button type="button" id="e-cpick">Choose…</button><button type="button" id="e-cplay" title="Play">▶</button></div></div>
    <div class="field"><span>Drop sound</span><select id="e-drop"><option value="">Game default</option><option value="disable"${s.dropSound === 'disable' ? ' selected' : ''}>Muted</option><option value="enable"${s.dropSound === 'enable' ? ' selected' : ''}>On</option></select></div>
    <p class="note">Sounds 1–16 are the game's own and only play in game. Custom files are copied next to your filters.</p>
    <h3>Minimap icon</h3>
    <div class="field"><span>Icon</span><div class="inline"><select id="e-icon"><option value="">Not set</option><option value="off"${s.icon === 'off' ? ' selected' : ''}>Off</option><option value="on"${iconOn ? ' selected' : ''}>Show</option></select>
      <select id="e-isize"${iconOn ? '' : ' disabled'}>${[['0', 'Large'], ['1', 'Medium'], ['2', 'Small']].map(([v, l]) => `<option value="${v}"${iconOn && String(s.icon.size) === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div></div>
    <div class="field"><span></span><div class="inline"><select id="e-icolor"${iconOn ? '' : ' disabled'}>${opts(K.COLORS, iconOn ? s.icon.color : 'White')}</select><select id="e-ishape"${iconOn ? '' : ' disabled'}>${opts(K.SHAPES, iconOn ? s.icon.shape : 'Circle')}</select></div></div>
    <h3>Light beam</h3>
    <div class="field"><span>Beam</span><div class="inline"><select id="e-eff"><option value="">Not set</option><option value="off"${s.effect === 'off' ? ' selected' : ''}>Off</option>${opts(K.COLORS, effOn ? s.effect.color : '')}</select><label class="inline note"><input type="checkbox" id="e-temp"${effOn && s.effect.temp ? ' checked' : ''}${effOn ? '' : ' disabled'}> Only while dropping</label></div></div>
    </fieldset>
    <h3>Rules using this look</h3>
    <div class="examples">${ex.map(x => `<div title="${esc(x)}">${esc(x)}</div>`).join('') || '<div>No item conditions</div>'}${g.blocks.length > 60 ? `<div>…and ${g.blocks.length - 60} more</div>` : ''}</div>
    <div class="row" style="margin-top:10px"><button type="button" id="e-rules">Show in Rules</button></div>`;
  wireEditor();
}
function summaryOf(b) {
  const bits = [];
  for (const it of b.items) {
    if (/^(Set|Play|Minimap|Custom|Disable|Enable|Continue)/.test(it.keyword)) continue;
    bits.push(it.keyword + ' ' + (it.op ? it.op + ' ' : '') + it.args.slice(0, 3).map(a => a.v).join(', ') + (it.args.length > 3 ? ` +${it.args.length - 3}` : ''));
  }
  return bits.join(' · ');
}
function patch(p) {
  const g = currentGroup(); if (!g) return;
  setText(F.applyStyle(S.model, g.blocks, p), true);
}
function wireEditor() {
  const on = (id, ev, fn) => $(id)?.addEventListener(ev, fn);
  on('e-vis', 'change', e => patch({ visibility: e.target.value }));
  const font = v => patch({ font: v ? Number(v) : null });
  on('e-font', 'change', e => font(e.target.value));
  on('e-font', 'input', e => { $('e-fontn').value = e.target.value; });
  on('e-fontn', 'change', e => font(e.target.value));
  for (const [id, key, def] of [['e-text', 'text', 255], ['e-border', 'border', 255], ['e-bg', 'bg', 240]]) {
    const val = () => fromHex($(id).value, Number($(id + '-a').value));
    on(id + '-on', 'change', e => patch({ [key]: e.target.checked ? val() : null }));
    on(id, 'change', () => patch({ [key]: val() }));
    on(id + '-a', 'change', () => patch({ [key]: val() }));
    void def;
  }
  const snd = () => { const v = $('e-snd').value; return v === '' ? null : v === 'None' ? 'None' : { id: Number(v), volume: Number($('e-vol').value || 300), positional: $('e-pos').checked }; };
  on('e-snd', 'change', () => patch({ sound: snd() }));
  on('e-vol', 'change', () => patch({ sound: snd() }));
  on('e-pos', 'change', () => patch({ sound: snd() }));
  on('e-cfile', 'change', e => patch({ custom: e.target.value.trim() ? { file: e.target.value.trim(), volume: 100, optional: true } : null }));
  on('e-cpick', 'click', async () => { const n = await run(() => api.pickSound(S.game)); if (n) patch({ custom: { file: n, volume: 100, optional: true } }); });
  on('e-cplay', 'click', async () => {
    const f = $('e-cfile').value.trim(); if (!f) return toast('No custom sound set.');
    const src = await run(() => api.readSound(S.game, f)); if (!src) return toast('Sound file not found in the filter folder.', true);
    new Audio(src).play().catch(() => toast('Could not play that file.', true));
  });
  on('e-drop', 'change', e => patch({ dropSound: e.target.value || null }));
  const icon = () => { const v = $('e-icon').value; return v === '' ? null : v === 'off' ? 'off' : { size: Number($('e-isize').value), color: $('e-icolor').value, shape: $('e-ishape').value }; };
  for (const id of ['e-icon', 'e-isize', 'e-icolor', 'e-ishape']) on(id, 'change', () => patch({ icon: icon() }));
  const eff = () => { const v = $('e-eff').value; return v === '' ? null : v === 'off' ? 'off' : { color: v, temp: $('e-temp').checked }; };
  on('e-eff', 'change', () => patch({ effect: eff() }));
  on('e-temp', 'change', () => patch({ effect: eff() }));
  on('e-rules', 'click', () => { S.ruleFilter = S.sel.blocks.slice(); switchTab('rules'); });
}

// ---------- item check ----------
function readItem() {
  const v = id => $('i-' + id).value.trim();
  const n = id => v(id) === '' ? undefined : Number(v(id));
  const it = { class: v('class') || undefined, baseType: v('baseType') || undefined, rarity: v('rarity') || undefined,
    itemLevel: n('itemLevel'), areaLevel: n('areaLevel'), quality: n('quality'), sockets: n('sockets'), stackSize: n('stackSize'),
    gemLevel: n('gemLevel'), width: n('width'), height: n('height'),
    identified: $('i-identified').checked, corrupted: $('i-corrupted').checked, mirrored: $('i-mirrored').checked,
    mods: v('mods') ? v('mods').split(',').map(s => s.trim()).filter(Boolean) : [] };
  it[S.game === 2 ? 'waystoneTier' : 'mapTier'] = n('tier');
  return it;
}
function renderCheck() {
  const item = readItem();
  if (!item.class && !item.baseType) { $('result').innerHTML = '<p class="mute">Fill in at least a class or a base type.</p>'; return; }
  const r = F.match(S.model, item, S.game, K);
  const name = item.baseType || item.class;
  const verdict = r.fallthrough ? 'No rule matches, so the game shows it with its default look.' : r.visible ? `Shown by rule ${r.trail[r.trail.length - 1].block + 1}.` : `Hidden by rule ${r.trail[r.trail.length - 1].block + 1}. Holding Alt still shows it.`;
  $('result').innerHTML = `${stageHTML(Object.assign({}, r.style || {}, { visibility: r.kind }), name, true)}<p><b>${esc(verdict)}</b>${r.trail.length > 1 ? ` ${r.trail.length - 1} earlier rule${r.trail.length > 2 ? 's' : ''} added to the look with Continue.` : ''}</p>
    <div class="trail">${r.trail.map(t => { const b = S.model.blocks[t.block]; return `<div><div class="row"><b>Rule ${t.block + 1}</b><span class="mute">${esc(b.tags.type ? b.tags.type + ' · ' + (b.tags.tier || '') : '')}</span><button type="button" data-editblock="${t.block}">Edit this look</button></div><pre>${esc(F.blockText(S.model, b))}</pre></div>`; }).join('')}</div>`;
}

// ---------- rules ----------
function renderRules() {
  const q = $('rq').value.toLowerCase();
  const probs = F.validate(S.model, S.game, K);
  const bad = new Map(); for (const p of probs) { if (!bad.has(p.block)) bad.set(p.block, []); bad.get(p.block).push(p.msg); }
  let list = S.model.blocks;
  if (S.ruleFilter) list = list.filter(b => S.ruleFilter.includes(b.index));
  if (q) list = list.filter(b => F.blockText(S.model, b).toLowerCase().includes(q));
  const shown = list.slice(0, 150);
  $('rcount').innerHTML = `${list.length} of ${S.model.blocks.length} rules${list.length > 150 ? ', first 150 shown' : ''}${S.ruleFilter ? ' · <button class="link" id="rclear">show all</button>' : ''}`;
  $('rclear')?.addEventListener('click', () => { S.ruleFilter = null; renderRules(); });
  $('rules').innerHTML = shown.map(b => {
    const text = F.blockText(S.model, b);
    return `<div class="rule"><header><span>Rule ${b.index + 1} · line ${b.start + 1}${bad.has(b.index) ? ` · <span class="warn">${esc(bad.get(b.index).join('; '))}</span>` : ''}</span><button type="button" data-apply="${b.index}" ${S.file.online ? 'disabled' : ''}>Apply edit</button></header><textarea rows="${Math.min(14, text.split('\n').length + 1)}" data-block="${b.index}" spellcheck="false">${esc(text)}</textarea></div>`;
  }).join('') || '<p class="mute">No rules match.</p>';
}

// ---------- actions ----------
async function save() {
  if (!S.file || S.file.online || S.text === S.saved) return;
  const mt = await run(() => api.write(S.file.path, S.text));
  if (!mt) return;
  S.mtime = mt;
  S.saved = S.text; toast('Saved. Press reload next to Item Filter in the game\'s options.');
  const r = await run(() => api.list(S.game)); if (r) { S.files = r.files; S.file = S.files.find(f => f.path === S.file.path) || S.file; }
  renderList(); renderHead();
}
function undo() { if (!S.undo.length) return; S.text = S.undo.pop(); reparse(); renderAll(); }
const STARTER = g => `# Filter made with PoE Filter Manager for Path of Exile ${g}
# Rules run top to bottom; the first rule that matches an item decides its look.

Show # $type->currency $tier->t1 !currency_top
\tClass == "Stackable Currency"
\tBaseType == "Divine Orb" "Mirror of Kalandra"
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
async function newFilter() {
  const r = await ask('New filter', [{ id: 'name', label: 'Name', value: 'My filter' }, { id: 'from', type: 'select', label: 'Start from', options: [{ value: 'starter', label: 'Simple starter (currency, uniques, rares)' }, { value: 'empty', label: 'Empty file' }].concat(S.file ? [{ value: 'copy', label: `Copy of ${S.file.name}` }] : []) }]);
  if (!r) return;
  const text = r.from === 'copy' ? S.text : r.from === 'empty' ? '# New filter\n' : STARTER(S.game);
  const p = await run(() => api.create(S.game, r.name, text)); if (!p) return;
  await closeFile(true); await loadList(); openFile(p);
}
async function duplicate() {
  const r = await ask('Duplicate filter', [{ id: 'name', label: 'Name of the copy', value: S.file.name + ' copy' }]); if (!r) return;
  const p = await run(() => api.create(S.game, r.name, S.text)); if (!p) return;
  S.saved = S.text; await closeFile(false); await loadList(); openFile(p);
}
async function rename() {
  const r = await ask('Rename filter', [{ id: 'name', label: 'New name', value: S.file.name }]); if (!r) return;
  if (S.text !== S.saved) await save();
  const p = await run(() => api.rename(S.file.path, r.name)); if (!p) return;
  await closeFile(false); await loadList(); openFile(p);
}
async function remove() {
  const r = await ask('Delete filter', [{ type: 'text', label: `Move ${S.file.name} to the Recycle Bin? A backup is kept too.` }]); if (!r) return;
  const ok = await run(() => api.trash(S.file.path)); if (!ok) return;
  await closeFile(false); loadList();
}
function switchTab(t) {
  S.tab = t;
  for (const b of document.querySelectorAll('.tabs button')) b.classList.toggle('on', b.dataset.tab === t);
  for (const s of document.querySelectorAll('.tab')) s.hidden = s.id !== 't-' + t;
  if (t !== 'rules') S.ruleFilter = null;
  renderAll();
}

// ---------- wiring ----------
document.querySelector('.games').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setGame(Number(b.dataset.game)); });
$('pick').onclick = pickFolder;
$('openDir').onclick = () => run(() => api.openFolder(S.game));
$('backups').onclick = () => run(() => api.backupsFolder());
$('q').oninput = renderList;
$('files').addEventListener('click', e => { const b = e.target.closest('.file'); if (b) openFile(b.dataset.path); });
$('new').onclick = newFilter; $('dup').onclick = duplicate; $('ren').onclick = rename; $('del').onclick = remove;
$('save').onclick = save; $('undo').onclick = undo;
document.querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) switchTab(b.dataset.tab); });
for (const [box, mode] of [['looks', 'look'], ['tiers', 'tier']]) {
  $(box).addEventListener('click', e => { const c = e.target.closest('.look'); if (c) selectGroup(c.dataset.key, mode); });
  $(box).addEventListener('keydown', e => { if (e.key === 'Enter') { const c = e.target.closest('.look'); if (c) selectGroup(c.dataset.key, mode); } });
}
$('lq').oninput = () => renderGroups('look'); $('tq').oninput = () => renderGroups('tier');
$('showHidden').onchange = () => renderGroups('look');
$('item').addEventListener('input', renderCheck); $('item').addEventListener('change', renderCheck);
$('result').addEventListener('click', e => {
  const b = e.target.closest('[data-editblock]'); if (!b) return;
  const bi = Number(b.dataset.editblock);
  const g = F.groups(S.model, 'look').find(x => x.blocks.includes(bi));
  if (g) { S.sel = { key: g.key, mode: 'look', blocks: g.blocks, label: g.label, section: g.section }; renderEditor(); }
});
$('rq').oninput = renderRules;
$('rules').addEventListener('click', e => {
  const b = e.target.closest('[data-apply]'); if (!b) return;
  const bi = Number(b.dataset.apply), ta = document.querySelector(`textarea[data-block="${bi}"]`);
  const before = S.model.blocks.length;
  const text = F.replaceBlock(S.model, S.model.blocks[bi], ta.value);
  if (F.parse(text).blocks.length !== before) toast('That edit changed the number of rules; selections were reset.');
  setText(text); toast('Rule updated.');
});
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !/TEXTAREA|INPUT/.test(document.activeElement.tagName)) { e.preventDefault(); undo(); }
});
api.onFolderChanged(async g => {
  if (g !== S.game) return;
  const r = await run(() => api.list(S.game)); if (!r) return;
  S.files = r.files; renderList();
  if (S.file) {
    const f = S.files.find(x => x.path === S.file.path);
    if (f && f.mtime > S.mtime + 1000 && S.text === S.saved) { S.mtime = f.mtime; const t = await run(() => api.read(f.path)); if (t != null && t !== S.text) { S.text = S.saved = t; S.undo = []; reparse(); renderAll(); toast('Reloaded: the file changed on disk.'); } }
  }
});
window.addEventListener('beforeunload', e => { if (S.file && S.text !== S.saved) { e.preventDefault(); e.returnValue = ''; } });

setGame(S.game);
})();
