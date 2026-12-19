const { contextBridge, ipcRenderer } = require('electron');

const call = (name, ...args) => ipcRenderer.invoke(name, ...args).then(r => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
});

contextBridge.exposeInMainWorld('api', {
  folders: () => call('folders'),
  settings: () => call('settings'),
  setSettings: s => call('set-settings', s),
  pickFolder: game => call('pick-folder', game),
  list: game => call('list', game),
  read: p => call('read', p),
  write: (p, text, note) => call('write', p, text, note),
  create: (game, name, text, note) => call('create', game, name, text, note),
  rename: (p, name) => call('rename', p, name),
  trash: p => call('trash', p),
  history: p => call('history', p),
  historyRead: (p, id) => call('history-read', p, id),
  openFolder: game => call('open-folder', game),
  neversink: (game, strictness) => call('neversink', game, strictness),
  importFile: () => call('import-file'),
  pickSound: game => call('pick-sound', game),
  readSound: (game, name) => call('read-sound', game, name),
  themes: () => call('themes'),
  pob: input => call('pob', input),
  saveThemes: list => call('save-themes', list),
  onFolderChanged: fn => ipcRenderer.on('folder-changed', (_e, g) => fn(g))
});
