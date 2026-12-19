const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

const CONFIG = () => path.join(app.getPath('userData'), 'config.json');
const BACKUPS = () => path.join(app.getPath('userData'), 'backups');
const KEEP_BACKUPS = 20;

function readConfig() {
  try { return JSON.parse(fs.readFileSync(CONFIG(), 'utf8')); } catch { return {}; }
}
function writeConfig(c) {
  fs.mkdirSync(path.dirname(CONFIG()), { recursive: true });
  fs.writeFileSync(CONFIG(), JSON.stringify(c, null, 2));
}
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
  const c = readConfig();
  const f = c.folders || {};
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

function listFilters(game) {
  const dir = folders()[game];
  if (!dir || !fs.existsSync(dir)) return { dir, exists: false, files: [] };
  const out = [];
  const scan = (d, online) => {
    let names = [];
    try { names = fs.readdirSync(d); } catch { return; }
    for (const n of names) {
      // Online filters are stored without an extension; local ones must end in .filter.
      if (!online && !n.toLowerCase().endsWith('.filter')) continue;
      const p = path.join(d, n);
      const st = fs.statSync(p);
      if (!st.isFile()) continue;
      out.push({ name: n.replace(/\.filter$/i, ''), path: p, size: st.size, mtime: st.mtimeMs, online, head: readHead(p) });
    }
  };
  scan(dir, false);
  scan(path.join(dir, 'OnlineFilters'), true);
  out.sort((a, b) => a.online - b.online || a.name.localeCompare(b.name));
  return { dir, exists: true, files: out };
}
function readHead(p) {
  try {
    const fd = fs.openSync(p, 'r');
    const buf = Buffer.alloc(2048);
    const n = fs.readSync(fd, buf, 0, 2048, 0);
    fs.closeSync(fd);
    return buf.slice(0, n).toString('utf8');
  } catch { return ''; }
}
function backup(p) {
  if (!fs.existsSync(p)) return;
  const dir = path.join(BACKUPS(), path.basename(path.dirname(p)).replace(/\s+/g, '_'));
  fs.mkdirSync(dir, { recursive: true });
  const base = path.basename(p, '.filter');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  fs.copyFileSync(p, path.join(dir, `${base}.${stamp}.filter`));
  const old = fs.readdirSync(dir).filter(n => n.startsWith(base + '.')).sort();
  while (old.length > KEEP_BACKUPS) fs.unlinkSync(path.join(dir, old.shift()));
}

const watchers = {};
function watch(win) {
  for (const g of [1, 2]) {
    if (watchers[g]) { watchers[g].close(); delete watchers[g]; }
    const dir = folders()[g];
    if (!dir || !fs.existsSync(dir)) continue;
    let t = null;
    try {
      watchers[g] = fs.watch(dir, () => { clearTimeout(t); t = setTimeout(() => win.webContents.send('folder-changed', g), 300); });
    } catch { /* watching is a convenience */ }
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1400, height: 900, minWidth: 900, minHeight: 600,
    backgroundColor: '#14100c', title: 'PoE Filter Manager',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.removeMenu();
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  watch(win);

  const h = (name, fn) => ipcMain.handle(name, async (_e, ...a) => {
    try { return { ok: true, value: await fn(...a) }; } catch (err) { return { ok: false, error: err.message }; }
  });
  h('folders', () => folders());
  h('pick-folder', async game => {
    const r = await dialog.showOpenDialog(win, { title: `Choose your Path of Exile ${game === 2 ? '2 ' : ''}folder`, defaultPath: folders()[game] || app.getPath('documents'), properties: ['openDirectory'] });
    if (r.canceled || !r.filePaths[0]) return folders();
    const c = readConfig(); c.folders = Object.assign({}, c.folders, { [game]: r.filePaths[0] }); writeConfig(c);
    watch(win);
    return folders();
  });
  h('list', game => listFilters(game));
  h('read', p => fs.readFileSync(guard(p), 'utf8'));
  h('write', (p, text) => { p = guard(p); backup(p); fs.writeFileSync(p, text, 'utf8'); return fs.statSync(p).mtimeMs; });
  h('create', (game, name, text) => {
    const dir = folders()[game];
    if (!dir) throw new Error('Choose the folder first.');
    const p = path.join(dir, safeName(name));
    if (fs.existsSync(p)) throw new Error('A filter with that name already exists.');
    fs.writeFileSync(p, text, 'utf8');
    return p;
  });
  h('rename', (p, name) => {
    p = guard(p);
    const to = path.join(path.dirname(p), safeName(name));
    if (fs.existsSync(to)) throw new Error('A filter with that name already exists.');
    fs.renameSync(p, to);
    return to;
  });
  h('trash', async p => { p = guard(p); backup(p); await shell.trashItem(p); return true; });
  h('open-folder', game => { const d = folders()[game]; if (d) shell.openPath(d); return true; });
  h('backups-folder', () => { fs.mkdirSync(BACKUPS(), { recursive: true }); shell.openPath(BACKUPS()); return true; });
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
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
