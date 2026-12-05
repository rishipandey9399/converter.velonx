const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('converterDesktop', {
  isDesktop: true,
  platform: process.platform,
  onOpenDonutFiles: (cb) => {
    const listener = (_event, paths) => cb(paths);
    ipcRenderer.on('donut:open-files', listener);
    return () => ipcRenderer.removeListener('donut:open-files', listener);
  },
  notifyDonutReady: () => ipcRenderer.send('donut:ready'),
  readApprovedFile: (filePath) => ipcRenderer.invoke('desktop:read-file', filePath),
  saveBesideOriginal: (originalPath, outputFilename, bytes) =>
    ipcRenderer.invoke('desktop:save-beside', { originalPath, outputFilename, bytes }),
  closeDonutWindow: () => ipcRenderer.send('donut:close'),
  showMainWindow: () => ipcRenderer.send('app:show-main'),
  getExplorerIntegrationStatus: () => ipcRenderer.invoke('explorer:get-status'),
  setContextMenuEnabled: (enabled) => ipcRenderer.invoke('explorer:set-menu', Boolean(enabled)),
  notify: (title, body) => ipcRenderer.send('desktop:notify', { title, body }),
});
