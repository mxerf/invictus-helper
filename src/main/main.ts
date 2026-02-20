import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { watch } from 'chokidar';
import archiver from 'archiver';

let mainWindow: BrowserWindow | null = null;
let watcher: ReturnType<typeof watch> | null = null;

interface AppConfig {
  sourceFolder: string;
  backupFolder: string;
  maxBackups: number;
  compress: boolean;
}

const configPath = path.join(app.getPath('userData'), 'config.json');

function loadConfig(): AppConfig {
  const defaults: AppConfig = {
    sourceFolder: '',
    backupFolder: '',
    maxBackups: 10,
    compress: false,
  };
  try {
    if (fs.existsSync(configPath)) {
      const data = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      return { ...defaults, ...data };
    }
  } catch {}
  return defaults;
}

function saveConfig(config: Partial<AppConfig>) {
  const current = loadConfig();
  const updated = { ...current, ...config };
  fs.writeFileSync(configPath, JSON.stringify(updated, null, 2));
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 320,
    height: 340,
    minWidth: 280,
    minHeight: 280,
    maxWidth: 400,
    maxHeight: 500,
    frame: false,
    transparent: true,
    resizable: true,
    icon: app.isPackaged
      ? path.join(process.resourcesPath, 'icon.ico')
      : path.join(__dirname, '../../build/icons/icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    autoHideMenuBar: true,
  });

  const isDev = !app.isPackaged;
  
  if (isDev) {
    const tryPorts = [5173, 5174, 5175];
    const tryLoad = async () => {
      for (const port of tryPorts) {
        try {
          await mainWindow!.loadURL(`http://localhost:${port}`);
          return;
        } catch {}
      }
    };
    tryLoad();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (watcher) {
    watcher.close();
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

ipcMain.handle('select-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow!, {
    properties: ['openDirectory'],
  });
  return result.canceled ? null : result.filePaths[0];
});

function copyFileWithDir(src: string, dest: string) {
  const destDir = path.dirname(dest);
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }
  fs.copyFileSync(src, dest);
}

function copyRecursive(src: string, dest: string) {
  if (fs.statSync(src).isDirectory()) {
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest, { recursive: true });
    }
    const entries = fs.readdirSync(src);
    for (const entry of entries) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    copyFileWithDir(src, dest);
  }
}

function rotateBackups(backupFolder: string, maxBackups: number) {
  if (maxBackups <= 0) return;

  const entries = fs.readdirSync(backupFolder)
    .filter(name => name.startsWith('backup-'))
    .map(name => ({
      name,
      fullPath: path.join(backupFolder, name),
      mtime: fs.statSync(path.join(backupFolder, name)).mtime.getTime(),
    }))
    .sort((a, b) => a.mtime - b.mtime);

  const toDelete = entries.slice(0, Math.max(0, entries.length - maxBackups));
  for (const entry of toDelete) {
    fs.rmSync(entry.fullPath, { recursive: true, force: true });
  }
}

function createZipBackup(sourceFolder: string, zipPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(zipPath);
    const archive = archiver('zip', { zlib: { level: 6 } });

    output.on('close', resolve);
    archive.on('error', reject);

    archive.pipe(output);
    archive.directory(sourceFolder, false);
    archive.finalize();
  });
}

async function createBackup(sourceFolder: string, backupFolder: string, changedFile: string, settings: { maxBackups: number; compress: boolean }) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const baseName = `backup-${timestamp}`;

  try {
    if (settings.compress) {
      const zipPath = path.join(backupFolder, `${baseName}.zip`);
      await createZipBackup(sourceFolder, zipPath);
      rotateBackups(backupFolder, settings.maxBackups);
      return { success: true, backupDir: zipPath, changedFile };
    } else {
      const backupDir = path.join(backupFolder, baseName);
      copyRecursive(sourceFolder, backupDir);
      rotateBackups(backupFolder, settings.maxBackups);
      return { success: true, backupDir, changedFile };
    }
  } catch (error) {
    return { success: false, error: String(error) };
  }
}

ipcMain.handle('get-config', () => {
  return loadConfig();
});

ipcMain.handle('save-config', (_event, config: Partial<AppConfig>) => {
  saveConfig(config);
  return { success: true };
});

ipcMain.handle('start-watching', async () => {
  const config = loadConfig();
  const { sourceFolder, backupFolder } = config;

  if (!sourceFolder || !backupFolder) {
    return { success: false, error: 'Папки не выбраны' };
  }

  if (watcher) {
    await watcher.close();
  }

  if (!fs.existsSync(sourceFolder)) {
    return { success: false, error: 'Исходная папка не существует' };
  }

  if (!fs.existsSync(backupFolder)) {
    fs.mkdirSync(backupFolder, { recursive: true });
  }

  let debounceTimer: NodeJS.Timeout | null = null;
  let pendingFile: string | null = null;

  watcher = watch(sourceFolder, {
    ignored: /(^|[\/\\])\../,
    persistent: true,
    ignoreInitial: true,
  });

  watcher.on('all', (event: string, filePath: string) => {
    if (event === 'add' || event === 'change' || event === 'unlink') {
      pendingFile = filePath;
      
      if (debounceTimer) {
        clearTimeout(debounceTimer);
      }
      
      debounceTimer = setTimeout(async () => {
        const cfg = loadConfig();
        const settings = { maxBackups: cfg.maxBackups, compress: cfg.compress };
        const result = await createBackup(sourceFolder, backupFolder, pendingFile!, settings);
        if (mainWindow) {
          mainWindow.webContents.send('backup-created', result);
        }
        debounceTimer = null;
        pendingFile = null;
      }, 1000);
    }
  });

  return { success: true };
});

ipcMain.handle('stop-watching', async () => {
  if (watcher) {
    await watcher.close();
    watcher = null;
  }
  return { success: true };
});
