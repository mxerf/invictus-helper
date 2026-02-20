import { contextBridge, ipcRenderer } from 'electron';

interface AppConfig {
  sourceFolder: string;
  backupFolder: string;
  maxBackups: number;
  compress: boolean;
}

contextBridge.exposeInMainWorld('electronAPI', {
  selectFolder: () => ipcRenderer.invoke('select-folder'),
  startWatching: () => ipcRenderer.invoke('start-watching'),
  stopWatching: () => ipcRenderer.invoke('stop-watching'),
  getConfig: () => ipcRenderer.invoke('get-config') as Promise<AppConfig>,
  saveConfig: (config: Partial<AppConfig>) => ipcRenderer.invoke('save-config', config),
  onBackupCreated: (callback: (result: any) => void) => {
    ipcRenderer.on('backup-created', (_event, result) => callback(result));
  },
  removeBackupListener: () => {
    ipcRenderer.removeAllListeners('backup-created');
  },
});
