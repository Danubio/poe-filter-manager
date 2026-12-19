const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const zlib = require('zlib');
const fs = require('fs');
const os = require('os');

const CONFIG = () => path.join(app.getPath('userData'), 'config.json');
const HISTORY = () => path.join(app.getPath('userData'), 'history');
const THEMES = () => path.join(app.getPath('userData'), 'themes.json');
const KEEP_VERSIONS = 20;
const NEVERSINK = {
  1: 'https://raw.githubusercontent.com/NeverSinkDev/NeverSink-Filter/master/NeverSink%27s%20filter%20-%20{S}.filter',
  2: 'https://raw.githubusercontent.com/NeverSinkDev/NeverSink-PoE2litefilter/main/NeverSink%27s%20filter%202%20-%20{S}.filter'
};
const STRICTNESS = ['0-SOFT', '1-REGULAR', '2-SEMI-STRICT', '3-STRICT', '4-VERY-STRICT', '5-UBER-STRICT', '6-UBER-PLUS-STRICT'];

function readJSON(p, def) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return def; } }
function writeJSON(p, v) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(v, null, 2)); }
const readConfig = () => readJSON(CONFIG(), {});
const writeConfig = c => writeJSON(CONFIG(), c);

function defaultFolder(game) {
  const name = game === 2 ? 'Path of Exile 2' : 'Path of Exile';
  const candidates = [
    path.join(app.getPath('documents'), 'My Games', name),
    path.join(os.homedir(), 'OneDrive', 'Documents', 'My Games', name),
    path.join(os.homedir(), 'Documents', 'My Games', name)
  ];
  return candidates.find(p => fs.existsSync(p)) || null;
}
function folders() {
  const f = readConfig().folders || {};
  return { 1: f[1] || defaultFolder(1), 2: f[2] || defaultFolder(2) };
}

// Every path the renderer sends must sit inside one of the configured game folders.
function inside(p) {
  const real = path.resolve(p);
  return Object.values(folders()).some(f => f && (real === path.resolve(f) || real.startsWith(path.resolve(f) + path.sep)));
}
function guard(p) {
  if (!inside(p)) throw new Error('That file is outside your filter folders.');
  return path.resolve(p);
}
function safeName(name) {
  name = String(name).replace(/[\\/:*?"<>|]/g, '').trim();
  if (!name) throw new Error('Give the filter a name.');
  return name.toLowerCase().endsWith('.filter') ? name : name + '.filter';
}

// The game remembers the chosen filter in its config file, next to the filters.
function activeFilter(game) {
  const dir = folders()[game];
  if (!dir || !fs.existsSync(dir)) return null;
  let names = [];
  try { names = fs.readdirSync(dir).filter(n => /config\.ini$/i.test(n)); } catch { return null; }
  names.sort((a, b) => (/production/i.test(b) - /production/i.test(a)));
  for (const n of names) {
    try {
      const m = fs.readFileSync(path.join(dir, n), 'utf8').match(/^\s*item_filter\s*=\s*(.*?)\s*$/m);
      if (m && m[1]) return m[1].replace(/\.filter$/i, '');
    } catch { /* unreadable config: no marker */ }
  }
  return null;
}

function listFilters(game) {
  const dir = folders()[game];
  if (!dir || !fs.existsSync(dir)) return { dir, exists: false, files: [], active: null, sounds: [] };
  const out = [], sounds = [];
  const scan = (d, online) => {
    let names = [];
    try { names = fs.readdirSync(d); } catch { return; }
    for (const n of names) {
      const p = path.join(d, n);
      let st; try { st = fs.statSync(p); } catch { continue; }
      if (!st.isFile()) continue;
      if (!online && /\.(mp3|wav|ogg)$/i.test(n)) { sounds.push({ name: n, size: st.size }); continue; }
      // Online filters are stored without an extension; local ones must end in .filter.
      if (!online && !n.toLowerCase().endsWith('.filter')) continue;
      out.push({ name: n.replace(/\.filter$/i, ''), path: p, size: st.size, mtime: st.mtimeMs, online, head: readHead(p) });
    }
  };
  scan(dir, false);
  scan(path.join(dir, 'OnlineFilters'), true);
  out.sort((a, b) => a.online - b.online || b.mtime - a.mtime);
  return { dir, exists: true, files: out, active: activeFilter(game), sounds };
}
function readHead(p) {
  try {
    const fd = fs.openSync(p, 'r');
    const buf = Buffer.alloc(4096);
    const n = fs.readSync(fd, buf, 0, 4096, 0);
    fs.closeSync(fd);
    return buf.slice(0, n).toString('utf8');
  } catch { return ''; }
}

// ---------- history: a copy of the filter after every save, with a note ----------
function histDir(p) { return path.join(HISTORY(), path.basename(path.dirname(p)).replace(/[^\w.-]+/g, '_')); }
function histBase(p) { return path.basename(p).replace(/\.filter$/i, ''); }
function histList(p) {
  const dir = histDir(p), base = histBase(p) + '__';
  let names = [];
  try { names = fs.readdirSync(dir).filter(n => n.startsWith(base) && n.endsWith('.filter')); } catch { return []; }
  return names.sort().map(n => {
    const meta = readJSON(path.join(dir, n.replace(/\.filter$/, '.json')), {});
    return { id: n, time: meta.time || 0, note: meta.note || '', kind: meta.kind || 'save' };
  });
}
function snapshot(p, text, note, kind) {
  const dir = histDir(p);
  fs.mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  let id = `${histBase(p)}__${stamp}.filter`, k = 1;
  while (fs.existsSync(path.join(dir, id))) id = `${histBase(p)}__${stamp}-${k++}.filter`;
  fs.writeFileSync(path.join(dir, id), text, 'utf8');
  writeJSON(path.join(dir, id.replace(/\.filter$/, '.json')), { time: Date.now(), note: note || '', kind: kind || 'save' });
  const all = histList(p);
  while (all.length > KEEP_VERSIONS) {
    const old = all.shift();
    for (const ext of ['.filter', '.json']) try { fs.unlinkSync(path.join(dir, old.id.replace(/\.filter$/, ext))); } catch { /* gone */ }
  }
}
function histRead(p, id) {
  if (!/^[^\\/]+\.filter$/.test(id) || !id.startsWith(histBase(p) + '__')) throw new Error('Unknown version.');
  return fs.readFileSync(path.join(histDir(p), id), 'utf8');
}
function histMove(from, to) {
  const list = histList(from);
  if (!list.length) return;
  fs.mkdirSync(histDir(to), { recursive: true });
  for (const v of list) for (const ext of ['.filter', '.json']) {
    const a = path.join(histDir(from), v.id.replace(/\.filter$/, ext));
    const b = path.join(histDir(to), histBase(to) + '__' + v.id.slice(histBase(from).length + 2).replace(/\.filter$/, ext));
    try { fs.renameSync(a, b); } catch { /* keep going */ }
  }
}

const watchers = {};
function watch(win) {
  for (const g of [1, 2]) {
    if (watchers[g]) { watchers[g].close(); delete watchers[g]; }
    const dir = folders()[g];
    if (!dir || !fs.existsSync(dir)) continue;
    let t = null;
    try {
      watchers[g] = fs.watch(dir, () => { clearTimeout(t); t = setTimeout(() => !win.isDestroyed() && win.webContents.send('folder-changed', g), 300); });
    } catch { /* watching is a convenience */ }
  }
}

// Path of Building: a link (pobb.in, pastebin, poe.ninja) or the code itself -> the build's XML.
const POB_HOSTS = ['pobb.in', 'pastebin.com', 'poe.ninja'];
async function readPoB(input) {
  let code = String(input || '').trim();
  if (/^https:\/\//.test(code)) {
    const u = new URL(code);
    if (!POB_HOSTS.includes(u.hostname.replace(/^www\./, ''))) throw new Error('Only pobb.in, poe.ninja and pastebin links can be read.');
    let r;
    try { r = await fetch(u.href, { redirect: 'follow', signal: AbortSignal.timeout(15000) }); } catch { throw new Error(`Couldn't reach ${u.hostname}. Check your connection, or paste the code itself.`); }
    if (!POB_HOSTS.includes(new URL(r.url).hostname.replace(/^www\./, ''))) throw new Error('That link went somewhere else.');
    if (!r.ok) throw new Error(`Couldn't download the build (${r.status}).`);
    code = (await r.text()).trim();
    if (code.length > 2e6) throw new Error('That build is too big.');
  }
  const b64 = code.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  let xml;
  try { xml = zlib.inflateSync(Buffer.from(b64, 'base64'), { maxOutputLength: 20e6 }).toString('utf8'); } catch { throw new Error('That doesn\'t look like a Path of Building code.'); }
  if (!/<PathOfBuilding/i.test(xml)) throw new Error('That isn\'t a Path of Building export.');
  return xml;
}

async function download(url) {
  const r = await fetch(url, { redirect: 'follow' });
  if (!r.ok) throw new Error(`Download failed (${r.status}).`);
  const text = await r.text();
  if (!/^\s*(Show|Hide)\b/m.test(text)) throw new Error('That download is not a loot filter.');
  return text;
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440, height: 920, minWidth: 1100, minHeight: 680,
    backgroundColor: '#101114', title: 'PoE Filter Manager',
    icon: path.join(__dirname, 'renderer', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.removeMenu();
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', e => e.preventDefault());
  watch(win);

  const h = (name, fn) => ipcMain.handle(name, async (_e, ...a) => {
    try { return { ok: true, value: await fn(...a) }; } catch (err) { return { ok: false, error: err.message }; }
  });
  h('folders', () => folders());
  h('settings', () => { const c = readConfig(); return { welcomed: !!c.welcomed, game: c.game || 2, profiles: c.profiles || {}, tipsOff: c.tipsOff || {}, notNow: c.notNow || {} }; });
  h('set-settings', s => {
    const c = readConfig();
    if ('welcomed' in s) c.welcomed = !!s.welcomed;
    if (s.game === 1 || s.game === 2) c.game = s.game;
    for (const k of ['profiles', 'tipsOff', 'notNow']) if (s[k] && typeof s[k] === 'object') c[k] = JSON.parse(JSON.stringify(s[k]));
    writeConfig(c); return true;
  });
  h('pob', input => readPoB(input));
  h('pick-folder', async game => {
    const r = await dialog.showOpenDialog(win, { title: `Choose your Path of Exile ${game === 2 ? '2 ' : ''}folder`, defaultPath: folders()[game] || app.getPath('documents'), properties: ['openDirectory'] });
    if (r.canceled || !r.filePaths[0]) return folders();
    const c = readConfig(); c.folders = Object.assign({}, c.folders, { [game]: r.filePaths[0] }); writeConfig(c);
    watch(win);
    return folders();
  });
  h('list', game => listFilters(game));
  h('read', p => fs.readFileSync(guard(p), 'utf8'));
  h('write', (p, text, note) => {
    p = guard(p);
    if (fs.existsSync(p) && !histList(p).length) snapshot(p, fs.readFileSync(p, 'utf8'), 'Before the first save here', 'start');
    fs.writeFileSync(p, text, 'utf8');
    snapshot(p, text, note, 'save');
    return fs.statSync(p).mtimeMs;
  });
  h('create', (game, name, text, note) => {
    const dir = folders()[game];
    if (!dir) throw new Error('Choose the folder first.');
    const p = path.join(dir, safeName(name));
    if (fs.existsSync(p)) throw new Error('A filter with that name already exists.');
    fs.writeFileSync(p, text, 'utf8');
    snapshot(p, text, note || 'Created', 'start');
    return p;
  });
  h('rename', (p, name) => {
    p = guard(p);
    const to = path.join(path.dirname(p), safeName(name));
    if (fs.existsSync(to)) throw new Error('A filter with that name already exists.');
    fs.renameSync(p, to);
    histMove(p, to);
    return to;
  });
  h('trash', async p => { p = guard(p); snapshot(p, fs.readFileSync(p, 'utf8'), 'Deleted', 'save'); await shell.trashItem(p); return true; });
  h('history', p => histList(guard(p)));
  h('history-read', (p, id) => histRead(guard(p), id));
  h('open-folder', game => { const d = folders()[game]; if (d) shell.openPath(d); return true; });
  h('neversink', async (game, strictness) => {
    if (!STRICTNESS.includes(strictness) || !NEVERSINK[game]) throw new Error('Unknown strictness.');
    return download(NEVERSINK[game].replace('{S}', strictness));
  });
  h('import-file', async () => {
    const r = await dialog.showOpenDialog(win, { title: 'Choose a filter file', filters: [{ name: 'Loot filters', extensions: ['filter'] }, { name: 'All files', extensions: ['*'] }], properties: ['openFile'] });
    if (r.canceled || !r.filePaths[0]) return null;
    const st = fs.statSync(r.filePaths[0]);
    if (st.size > 20e6) throw new Error('That file is too big to be a loot filter.');
    const text = fs.readFileSync(r.filePaths[0], 'utf8');
    if (!/^\s*(Show|Hide|Minimal)\b/m.test(text)) throw new Error('That file has no filter rules in it.');
    return { name: path.basename(r.filePaths[0]).replace(/\.filter$/i, ''), text };
  });
  h('pick-sound', async game => {
    const r = await dialog.showOpenDialog(win, { title: 'Choose a sound', defaultPath: folders()[game] || undefined, filters: [{ name: 'Sounds', extensions: ['mp3', 'wav', 'ogg'] }], properties: ['openFile'] });
    if (r.canceled || !r.filePaths[0]) return null;
    const src = r.filePaths[0];
    const dir = folders()[game];
    // The game resolves relative names from the filter folder, so copy the sound there.
    if (dir && path.dirname(path.resolve(src)) !== path.resolve(dir)) {
      const to = path.join(dir, path.basename(src));
      if (!fs.existsSync(to)) fs.copyFileSync(src, to);
    }
    return path.basename(src);
  });
  h('read-sound', (game, name) => {
    const dir = folders()[game];
    const p = path.resolve(dir || '', name);
    if (!inside(p) || !fs.existsSync(p)) return null;
    const ext = path.extname(p).slice(1).toLowerCase();
    return `data:audio/${ext === 'mp3' ? 'mpeg' : ext};base64,` + fs.readFileSync(p).toString('base64');
  });
  h('themes', () => readJSON(THEMES(), []));
  h('save-themes', list => { if (!Array.isArray(list)) throw new Error('Bad themes.'); writeJSON(THEMES(), list.slice(0, 100)); return true; });
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
