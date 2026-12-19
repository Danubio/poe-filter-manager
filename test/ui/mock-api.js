// In-memory stand-in for the Electron preload API, for UI tests in a plain browser.
(() => {
  const files = window.__MOCK_FILES__ || {};
  const folders = { 1: 'C:\\Users\\you\\Documents\\My Games\\Path of Exile', 2: 'C:\\Users\\you\\Documents\\My Games\\Path of Exile 2' };
  const now = Date.now();
  const meta = {};
  const list = g => Object.keys(files).filter(p => p.startsWith(folders[g] + '\\')).map(p => {
    const online = p.includes('\\OnlineFilters\\');
    meta[p] = meta[p] || now - 3600e3;
    return { name: p.split('\\').pop().replace(/\.filter$/, ''), path: p, size: files[p].length, mtime: meta[p], online, head: files[p].slice(0, 2048) };
  });
  window.api = {
    folders: async () => folders,
    pickFolder: async () => folders,
    list: async g => ({ dir: folders[g], exists: true, files: list(g) }),
    read: async p => files[p],
    write: async (p, t) => { files[p] = t; meta[p] = Date.now(); window.__WRITES__ = (window.__WRITES__ || 0) + 1; return meta[p]; },
    create: async (g, name, t) => { const p = folders[g] + '\\' + name.replace(/\.filter$/, '') + '.filter'; if (files[p]) throw new Error('A filter with that name already exists.'); files[p] = t; return p; },
    rename: async (p, n) => { const to = p.replace(/[^\\]+$/, n + '.filter'); files[to] = files[p]; delete files[p]; return to; },
    trash: async p => { delete files[p]; return true; },
    openFolder: async () => true, backupsFolder: async () => true,
    pickSound: async () => 'divine.mp3', readSound: async () => null,
    onFolderChanged: () => {}
  };
})();
