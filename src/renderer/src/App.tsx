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

interface AppConfig {
  sourceFolder: string;
  backupFolder: string;
  maxBackups: number;
  compress: boolean;
}

declare global {
  interface Window {
    electronAPI: {
      selectFolder: () => Promise<string | null>;
      startWatching: () => Promise<{ success: boolean; error?: string }>;
      stopWatching: () => Promise<{ success: boolean }>;
      getConfig: () => Promise<AppConfig>;
      saveConfig: (config: Partial<AppConfig>) => Promise<{ success: boolean }>;
      onBackupCreated: (callback: (result: any) => void) => void;
      removeBackupListener: () => void;
    };
  }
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
    window.electronAPI.getConfig().then(setConfig);

    window.electronAPI.onBackupCreated((result) => {
      if (result.success) {
        setLastBackup(new Date().toLocaleTimeString());
        setBackupCount((c) => c + 1);
      }
    });

    return () => window.electronAPI.removeBackupListener();
  }, []);

  const handleSelectSource = async () => {
    const folder = await window.electronAPI.selectFolder();
    if (folder) {
      setConfig((c) => ({ ...c, sourceFolder: folder }));
      window.electronAPI.saveConfig({ sourceFolder: folder });
    }
  };

  const handleSelectBackup = async () => {
    const folder = await window.electronAPI.selectFolder();
    if (folder) {
      setConfig((c) => ({ ...c, backupFolder: folder }));
      window.electronAPI.saveConfig({ backupFolder: folder });
    }
  };

  const handleToggle = async () => {
    if (isWatching) {
      await window.electronAPI.stopWatching();
      setIsWatching(false);
    } else {
      const result = await window.electronAPI.startWatching();
      if (result.success) {
        setIsWatching(true);
        setBackupCount(0);
      }
    }
  };

  const updateSetting = <K extends keyof AppConfig>(key: K, value: AppConfig[K]) => {
    setConfig((c) => ({ ...c, [key]: value }));
    window.electronAPI.saveConfig({ [key]: value });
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
