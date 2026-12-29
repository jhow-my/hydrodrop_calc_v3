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
});
