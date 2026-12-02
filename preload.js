const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('auron', {
  status: () => ipcRenderer.invoke('auron:status'),
  saveToken: (t) => ipcRenderer.invoke('auron:saveToken', t),
  clearToken: () => ipcRenderer.invoke('auron:clearToken'),
  fetchTable: (tableId, fieldIds, opts) => ipcRenderer.invoke('auron:fetchTable', tableId, fieldIds, opts),
  writeStatus: () => ipcRenderer.invoke('auron:writeStatus'),
  saveWriteToken: (t) => ipcRenderer.invoke('auron:saveWriteToken', t),
  clearWriteToken: () => ipcRenderer.invoke('auron:clearWriteToken'),
  updateMessage: (p) => ipcRenderer.invoke('auron:updateMessage', p),
  checkUpdate: () => ipcRenderer.invoke('auron:checkUpdate'),
  openRelease: () => ipcRenderer.invoke('auron:openRelease'),
  aiStatus: () => ipcRenderer.invoke('auron:aiStatus'),
  saveAiKey: (k) => ipcRenderer.invoke('auron:saveAiKey', k),
  clearAiKey: () => ipcRenderer.invoke('auron:clearAiKey'),
  ai: (payload) => ipcRenderer.invoke('auron:ai', payload),
  onRefresh: (cb) => ipcRenderer.on('auron:refresh', () => cb()),
  onSettings: (cb) => ipcRenderer.on('auron:settings', () => cb()),
});
