import { useState, useEffect } from 'react';
import {
  FluentProvider,
  webDarkTheme,
  Button,
  Switch,
  SpinButton,
  Tooltip,
  Badge,
  Divider,
  Text,
  Card,
} from '@fluentui/react-components';
import {
  FolderRegular,
  SettingsRegular,
  PlayRegular,
  StopRegular,
  CheckmarkRegular,
  DismissRegular,
  ArchiveRegular,
} from '@fluentui/react-icons';
import { invoke } from '@tauri-apps/api/core';
import { listen, UnlistenFn } from '@tauri-apps/api/event';
import { open } from '@tauri-apps/plugin-dialog';

interface AppConfig {
  sourceFolder: string;
  backupFolder: string;
  maxBackups: number;
  compress: boolean;
}

interface BackupResult {
  success: boolean;
  backupDir?: string;
  changedFile?: string;
  error?: string;
}

function App() {
  const [config, setConfig] = useState<AppConfig>({
    sourceFolder: '',
    backupFolder: '',
    maxBackups: 10,
    compress: false,
  });
  const [isWatching, setIsWatching] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [lastBackup, setLastBackup] = useState<string | null>(null);
  const [backupCount, setBackupCount] = useState(0);

  useEffect(() => {
    invoke<AppConfig>('get_config').then(setConfig).catch(console.error);

    let unlisten: UnlistenFn | undefined;
    listen<BackupResult>('backup-created', (event) => {
      if (event.payload.success) {
        setLastBackup(new Date().toLocaleTimeString());
        setBackupCount((c) => c + 1);
      }
    }).then((fn) => {
      unlisten = fn;
    });

    return () => {
      if (unlisten) unlisten();
    };
  }, []);

  const handleSelectSource = async () => {
    const folder = await open({ directory: true, multiple: false });
    if (folder) {
      const folderPath = typeof folder === 'string' ? folder : folder[0];
      setConfig((c) => ({ ...c, sourceFolder: folderPath }));
      invoke('save_config', { config: { ...config, sourceFolder: folderPath } });
    }
  };

  const handleSelectBackup = async () => {
    const folder = await open({ directory: true, multiple: false });
    if (folder) {
      const folderPath = typeof folder === 'string' ? folder : folder[0];
      setConfig((c) => ({ ...c, backupFolder: folderPath }));
      invoke('save_config', { config: { ...config, backupFolder: folderPath } });
    }
  };

  const handleToggle = async () => {
    if (isWatching) {
      await invoke('stop_watching');
      setIsWatching(false);
    } else {
      try {
        await invoke('start_watching');
        setIsWatching(true);
        setBackupCount(0);
      } catch (e) {
        console.error(e);
      }
    }
  };

  const updateSetting = <K extends keyof AppConfig>(key: K, value: AppConfig[K]) => {
    const newConfig = { ...config, [key]: value };
    setConfig(newConfig);
    invoke('save_config', { config: newConfig });
  };

  const canStart = config.sourceFolder && config.backupFolder;

  return (
    <FluentProvider theme={webDarkTheme} style={{ height: '100%' }}>
      <div className="app">
        <div className="titlebar">
          <div className="title">
            <ArchiveRegular fontSize={18} />
            <span>Invictus Backup</span>
          </div>
          <Tooltip content="Настройки" relationship="label">
            <Button
              appearance="subtle"
              icon={<SettingsRegular />}
              onClick={() => setShowSettings((v) => !v)}
              className={showSettings ? 'active' : ''}
            />
          </Tooltip>
        </div>

        {showSettings ? (
          <Card className="settings-card">
            <div className="setting-item">
              <Text>Хранить бэкапов</Text>
              <SpinButton
                value={config.maxBackups}
                min={1}
                max={999}
                onChange={(_, data) => updateSetting('maxBackups', data.value || 10)}
                style={{ width: 90 }}
              />
            </div>
            <Divider />
            <div className="setting-item">
              <Text>Сжимать в ZIP</Text>
              <Switch
                checked={config.compress}
                onChange={(_, data) => updateSetting('compress', data.checked)}
              />
            </div>
          </Card>
        ) : (
          <>
            <div className="folders">
              <div className="folder-row" onClick={!isWatching ? handleSelectSource : undefined}>
                <FolderRegular fontSize={20} />
                <div className="folder-info">
                  <Text size={200} weight="medium">Источник</Text>
                  <Text size={100} className="path">
                    {config.sourceFolder || 'Не выбрано'}
                  </Text>
                </div>
              </div>
              <div className="folder-row" onClick={!isWatching ? handleSelectBackup : undefined}>
                <FolderRegular fontSize={20} />
                <div className="folder-info">
                  <Text size={200} weight="medium">Бэкапы</Text>
                  <Text size={100} className="path">
                    {config.backupFolder || 'Не выбрано'}
                  </Text>
                </div>
              </div>
            </div>

            <div className="status-section">
              <Button
                appearance={isWatching ? 'secondary' : 'primary'}
                icon={isWatching ? <StopRegular /> : <PlayRegular />}
                onClick={handleToggle}
                disabled={!canStart}
                size="large"
                className="toggle-btn"
              >
                {isWatching ? 'Остановить' : 'Запустить'}
              </Button>

              <div className="status-info">
                {isWatching ? (
                  <Badge appearance="filled" color="success" icon={<CheckmarkRegular />}>
                    Активно
                  </Badge>
                ) : (
                  <Badge appearance="ghost" color="subtle" icon={<DismissRegular />}>
                    Остановлено
                  </Badge>
                )}
                {lastBackup && (
                  <Text size={100} className="last-backup">
                    Последний: {lastBackup} ({backupCount})
                  </Text>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </FluentProvider>
  );
}

export default App;
