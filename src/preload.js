const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopPet', {
  getConfig: () => ipcRenderer.invoke('get-config'),
  openSettings: () => ipcRenderer.invoke('open-settings'),
  selectPetImage: () => ipcRenderer.invoke('select-pet-image'),
  selectPetSpriteSheet: () => ipcRenderer.invoke('select-pet-sprite-sheet'),
  updateConfig: (patch) => ipcRenderer.invoke('update-config', patch),
  resetPet: () => ipcRenderer.invoke('reset-pet'),
  movePetWindow: (delta) => ipcRenderer.send('move-pet-window', delta),
  onConfigUpdated: (callback) => {
    const listener = (_event, config) => callback(config);
    ipcRenderer.on('config-updated', listener);
    return () => ipcRenderer.removeListener('config-updated', listener);
  }
});
