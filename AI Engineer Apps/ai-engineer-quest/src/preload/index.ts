import { contextBridge, ipcRenderer } from 'electron'
import type { QuestApi } from '../shared/ipc'

// Exactly these functions reach the UI. Nothing else from Node or Electron.
const api: QuestApi = {
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  chooseDataFolder: (mode) => ipcRenderer.invoke('config:choose-folder', mode),
  switchDataFolder: (mode) => ipcRenderer.invoke('config:switch-folder', mode),
  useDefaultDataFolder: () => ipcRenderer.invoke('config:use-default-folder'),
  loadData: () => ipcRenderer.invoke('data:load'),
  saveData: (data) => ipcRenderer.invoke('data:save', data),
  listBackups: () => ipcRenderer.invoke('data:list-backups'),
  restoreBackup: (name) => ipcRenderer.invoke('data:restore', name),
  startFresh: () => ipcRenderer.invoke('data:start-fresh'),
  saveResumePrompt: (text) => ipcRenderer.invoke('files:save-resume', text),
  openExternal: (url) => ipcRenderer.invoke('shell:open-external', url),
  openDataFolder: () => ipcRenderer.invoke('shell:open-data-folder'),
  copyText: (text) => ipcRenderer.invoke('clipboard:write', text),
  onFlushRequest: (cb) => {
    const handler = (): void => {
      cb()
        .then((ok) => ipcRenderer.send('app:flushed', ok))
        .catch(() => ipcRenderer.send('app:flushed', false))
    }
    ipcRenderer.on('app:flush', handler)
    return () => ipcRenderer.removeListener('app:flush', handler)
  }
}

contextBridge.exposeInMainWorld('quest', api)
