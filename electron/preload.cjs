const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopApp', {
  isDesktopApp: true,
  platform: process.platform,
  getVersion: () => ipcRenderer.invoke('desktop:get-version'),
  print: () => ipcRenderer.send('desktop:print'),
  quit: () => ipcRenderer.send('desktop:quit'),
  reload: () => ipcRenderer.send('desktop:reload'),
  toggleFullscreen: () => ipcRenderer.send('desktop:toggle-fullscreen'),
  toggleDevTools: () => ipcRenderer.send('desktop:toggle-devtools'),
  zoom: (direction) => ipcRenderer.send('desktop:zoom', direction),
  editAction: (action) => ipcRenderer.send('desktop:edit', action),
  showSaveDialog: (defaultName) =>
    ipcRenderer.invoke('file:save-dialog', defaultName),
  showOpenDialog: () => ipcRenderer.invoke('file:open-dialog'),
  writeFile: (filePath, data) => ipcRenderer.invoke('file:write', filePath, data),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  downloadUpdate: () => ipcRenderer.invoke('updater:download'),
  installUpdate: () => ipcRenderer.send('updater:install'),
  openReleasesPage: () => ipcRenderer.send('updater:open-releases'),
  onUpdateStatus: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('updater:status', listener);
    return () => {
      ipcRenderer.removeListener('updater:status', listener);
    };
  },
});
