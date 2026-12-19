// In-memory stand-in for the Electron preload API, so the renderer runs in a plain browser for UI checks.
// Set window.__MOCK_FILES__ = { path: text } before this runs.
(() => {
  const files = window.__MOCK_FILES__ || {};
  const folders = { 1: 'C:\\Users\\you\\Documents\\My Games\\Path of Exile', 2: 'C:\\Users\\you\\Documents\\My Games\\Path of Exile 2' };
  const meta = {}, hist = {}, settings = Object.assign({ welcomed: false, game: 2, profiles: {}, tipsOff: {}, notNow: {} }, window.__MOCK_SETTINGS__ || {});
  let themes = [];
  const now = Date.now();
  const list = g => Object.keys(files).filter(p => p.startsWith(folders[g] + '\\') && !/\.(mp3|wav|ogg)$/.test(p)).map((p, i) => {
    const online = p.includes('\\OnlineFilters\\');
    meta[p] = meta[p] || now - (i + 1) * 3600e3 * 7;
    return { name: p.split('\\').pop().replace(/\.filter$/, ''), path: p, size: files[p].length, mtime: meta[p], online, head: files[p].slice(0, 4096) };
  });
  const snap = (p, text, note, kind) => { (hist[p] = hist[p] || []).push({ id: p.split('\\').pop().replace(/\.filter$/, '') + '__' + Date.now() + '_' + hist[p].length + '.filter', time: Date.now(), note, kind, text }); };
  window.api = {
    folders: async () => folders,
    settings: async () => settings,
    setSettings: async s => { Object.assign(settings, s); return true; },
    pickFolder: async () => folders,
    list: async g => ({ dir: folders[g], exists: true, files: list(g), active: window.__MOCK_ACTIVE__ && window.__MOCK_ACTIVE__[g] || null,
      sounds: Object.keys(files).filter(p => p.startsWith(folders[g] + '\\') && /\.(mp3|wav|ogg)$/.test(p)).map(p => ({ name: p.split('\\').pop(), size: 40960 })) }),
    read: async p => { if (!(p in files)) throw new Error('Not found'); return files[p]; },
    write: async (p, t, note) => { if (!hist[p]) snap(p, files[p], 'Before the first save here', 'start'); files[p] = t; meta[p] = Date.now(); snap(p, t, note, 'save'); window.__WRITES__ = (window.__WRITES__ || 0) + 1; return meta[p]; },
    create: async (g, name, t, note) => { const p = folders[g] + '\\' + name.replace(/\.filter$/, '') + '.filter'; if (files[p]) throw new Error('A filter with that name already exists.'); files[p] = t; meta[p] = Date.now(); snap(p, t, note || 'Created', 'start'); return p; },
    rename: async (p, n) => { const to = p.replace(/[^\\]+$/, n + '.filter'); files[to] = files[p]; delete files[p]; hist[to] = hist[p]; delete hist[p]; return to; },
    trash: async p => { delete files[p]; return true; },
    history: async p => (hist[p] || []).map(({ id, time, note, kind }) => ({ id, time, note, kind })),
    historyRead: async (p, id) => (hist[p] || []).find(h => h.id === id).text,
    openFolder: async () => true,
    neversink: async (g, s) => (window.__MOCK_NEVERSINK__ || files[Object.keys(files)[0]]).replace(/TYPE:\s*\S+/, 'TYPE:     ' + s),
    importFile: async () => ({ name: 'Imported', text: 'Show\n\tRarity Unique\n\tSetFontSize 40\n' }),
    pickSound: async () => 'divine.mp3', readSound: async () => null,
    themes: async () => themes, saveThemes: async l => { themes = l; return true; },
    pob: async input => { if (!window.__MOCK_POB__) throw new Error('No build in the mock.'); return window.__MOCK_POB__; },
    onFolderChanged: () => {}
  };
})();
