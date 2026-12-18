const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopApp', {
  isElectron: true,
  getVersion: () => ipcRenderer.invoke('app:get-version'),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  downloadUpdate: () => ipcRenderer.invoke('updater:download'),
  quitAndInstall: () => ipcRenderer.invoke('updater:install'),
  openExternal: (url) => ipcRenderer.invoke('shell:open-external', url),
  onUpdateStatus: (callback) => {
    const handler = (_, payload) => callback(payload);
    ipcRenderer.on('updater:status', handler);
    return () => ipcRenderer.removeListener('updater:status', handler);
  },
  // Permanent disk settings storage (%APPDATA%/Stickman Crime Studio/user-settings.json)
  loadSettings: () => ipcRenderer.invoke('settings:load'),
  saveSettings: (payload) => ipcRenderer.invoke('settings:save', payload),
  getSettingsPath: () => ipcRenderer.invoke('settings:get-path'),
  // Multi-Account Muse AI direct browser login & parallel generation
  museOpenLogin: (payload) => ipcRenderer.invoke('muse:open-login', payload),
  museCheckSession: (payload) => ipcRenderer.invoke('muse:check-session', payload),
  museLogout: (payload) => ipcRenderer.invoke('muse:logout', payload),
  museGenerateImage: (payload) => ipcRenderer.invoke('muse:generate-image', payload),
  museToggleWorkers: (visible) => ipcRenderer.invoke('muse:toggle-workers', visible),
  onMuseAccountStatus: (callback) => {
    const handler = (_, payload) => callback(payload);
    ipcRenderer.on('muse:account-status', handler);
    return () => ipcRenderer.removeListener('muse:account-status', handler);
  },
});
