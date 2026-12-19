const { contextBridge, ipcRenderer } = require('electron');

const call = (name, ...args) => ipcRenderer.invoke(name, ...args).then(r => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
});

contextBridge.exposeInMainWorld('api', {
  folders: () => call('folders'),
  pickFolder: game => call('pick-folder', game),
  list: game => call('list', game),
  read: p => call('read', p),
  write: (p, text) => call('write', p, text),
  create: (game, name, text) => call('create', game, name, text),
  rename: (p, name) => call('rename', p, name),
  trash: p => call('trash', p),
  openFolder: game => call('open-folder', game),
  backupsFolder: () => call('backups-folder'),
  pickSound: game => call('pick-sound', game),
  readSound: (game, name) => call('read-sound', game, name),
  onFolderChanged: fn => ipcRenderer.on('folder-changed', (_e, g) => fn(g))
});
