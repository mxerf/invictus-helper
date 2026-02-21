use notify::{Config, RecommendedWatcher, RecursiveMode, Watcher, Event};
use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager, State};
use zip::write::SimpleFileOptions;
use zip::ZipWriter;
use chrono::Local;

#[derive(Debug, Serialize, Deserialize, Clone, Default)]
#[serde(rename_all = "camelCase")]
pub struct AppConfig {
    pub source_folder: String,
    pub backup_folder: String,
    pub max_backups: u32,
    pub compress: bool,
}

#[derive(Debug, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct BackupResult {
    pub success: bool,
    pub backup_dir: Option<String>,
    pub changed_file: Option<String>,
    pub error: Option<String>,
}

pub struct AppState {
    config: Mutex<AppConfig>,
    watcher: Mutex<Option<RecommendedWatcher>>,
    config_path: PathBuf,
}

impl AppState {
    pub fn new(config_path: PathBuf) -> Self {
        let config = Self::load_config(&config_path);
        Self {
            config: Mutex::new(config),
            watcher: Mutex::new(None),
            config_path,
        }
    }

    fn load_config(path: &Path) -> AppConfig {
        if path.exists() {
            if let Ok(content) = fs::read_to_string(path) {
                if let Ok(config) = serde_json::from_str(&content) {
                    return config;
                }
            }
        }
        AppConfig {
            source_folder: String::new(),
            backup_folder: String::new(),
            max_backups: 10,
            compress: false,
        }
    }

    fn save_config(&self, config: &AppConfig) {
        if let Ok(content) = serde_json::to_string_pretty(config) {
            let _ = fs::write(&self.config_path, content);
        }
    }
}

#[tauri::command]
async fn get_config(state: State<'_, AppState>) -> Result<AppConfig, String> {
    let config = state.config.lock().map_err(|e| e.to_string())?;
    Ok(config.clone())
}

#[tauri::command]
async fn save_config(state: State<'_, AppState>, config: AppConfig) -> Result<(), String> {
    let mut current = state.config.lock().map_err(|e| e.to_string())?;
    
    if !config.source_folder.is_empty() {
        current.source_folder = config.source_folder;
    }
    if !config.backup_folder.is_empty() {
        current.backup_folder = config.backup_folder;
    }
    if config.max_backups > 0 {
        current.max_backups = config.max_backups;
    }
    current.compress = config.compress;
    
    state.save_config(&current);
    Ok(())
}

#[tauri::command]
async fn select_folder() -> Result<Option<String>, String> {
    // Dialog is handled via the plugin from frontend
    Ok(None)
}

fn copy_recursive(src: &Path, dest: &Path) -> std::io::Result<()> {
    if src.is_dir() {
        fs::create_dir_all(dest)?;
        for entry in fs::read_dir(src)? {
            let entry = entry?;
            let src_path = entry.path();
            let dest_path = dest.join(entry.file_name());
            copy_recursive(&src_path, &dest_path)?;
        }
    } else {
        if let Some(parent) = dest.parent() {
            fs::create_dir_all(parent)?;
        }
        fs::copy(src, dest)?;
    }
    Ok(())
}

fn create_zip_backup(source_folder: &Path, zip_path: &Path) -> std::io::Result<()> {
    let file = File::create(zip_path)?;
    let mut zip = ZipWriter::new(file);
    let options = SimpleFileOptions::default()
        .compression_method(zip::CompressionMethod::Deflated)
        .compression_level(Some(6));

    fn add_to_zip(
        zip: &mut ZipWriter<File>,
        base: &Path,
        path: &Path,
        options: SimpleFileOptions,
    ) -> std::io::Result<()> {
        if path.is_dir() {
            for entry in fs::read_dir(path)? {
                let entry = entry?;
                add_to_zip(zip, base, &entry.path(), options)?;
            }
        } else {
            let relative = path.strip_prefix(base).unwrap_or(path);
            let name = relative.to_string_lossy();
            zip.start_file(name.to_string(), options)?;
            let mut file = File::open(path)?;
            let mut buffer = Vec::new();
            file.read_to_end(&mut buffer)?;
            zip.write_all(&buffer)?;
        }
        Ok(())
    }

    add_to_zip(&mut zip, source_folder, source_folder, options)?;
    zip.finish()?;
    Ok(())
}

fn rotate_backups(backup_folder: &Path, max_backups: u32) {
    if max_backups == 0 {
        return;
    }

    let mut entries: Vec<_> = fs::read_dir(backup_folder)
        .into_iter()
        .flatten()
        .flatten()
        .filter(|e| {
            e.file_name()
                .to_string_lossy()
                .starts_with("backup-")
        })
        .filter_map(|e| {
            let metadata = e.metadata().ok()?;
            let mtime = metadata.modified().ok()?;
            Some((e.path(), mtime))
        })
        .collect();

    entries.sort_by(|a, b| a.1.cmp(&b.1));

    let to_delete = entries.len().saturating_sub(max_backups as usize);
    for (path, _) in entries.into_iter().take(to_delete) {
        let _ = fs::remove_dir_all(&path).or_else(|_| fs::remove_file(&path));
    }
}

fn create_backup(
    source_folder: &str,
    backup_folder: &str,
    changed_file: &str,
    max_backups: u32,
    compress: bool,
) -> BackupResult {
    let timestamp = Local::now().format("%Y-%m-%dT%H-%M-%S").to_string();
    let base_name = format!("backup-{}", timestamp);
    let source_path = Path::new(source_folder);
    let backup_path = Path::new(backup_folder);

    if !backup_path.exists() {
        if let Err(e) = fs::create_dir_all(backup_path) {
            return BackupResult {
                success: false,
                backup_dir: None,
                changed_file: Some(changed_file.to_string()),
                error: Some(e.to_string()),
            };
        }
    }

    let result = if compress {
        let zip_path = backup_path.join(format!("{}.zip", base_name));
        match create_zip_backup(source_path, &zip_path) {
            Ok(_) => {
                rotate_backups(backup_path, max_backups);
                BackupResult {
                    success: true,
                    backup_dir: Some(zip_path.to_string_lossy().to_string()),
                    changed_file: Some(changed_file.to_string()),
                    error: None,
                }
            }
            Err(e) => BackupResult {
                success: false,
                backup_dir: None,
                changed_file: Some(changed_file.to_string()),
                error: Some(e.to_string()),
            },
        }
    } else {
        let dest_path = backup_path.join(&base_name);
        match copy_recursive(source_path, &dest_path) {
            Ok(_) => {
                rotate_backups(backup_path, max_backups);
                BackupResult {
                    success: true,
                    backup_dir: Some(dest_path.to_string_lossy().to_string()),
                    changed_file: Some(changed_file.to_string()),
                    error: None,
                }
            }
            Err(e) => BackupResult {
                success: false,
                backup_dir: None,
                changed_file: Some(changed_file.to_string()),
                error: Some(e.to_string()),
            },
        }
    };

    result
}

#[tauri::command]
async fn start_watching(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let config = state.config.lock().map_err(|e| e.to_string())?.clone();

    if config.source_folder.is_empty() || config.backup_folder.is_empty() {
        return Err("Папки не выбраны".to_string());
    }

    let source_path = PathBuf::from(&config.source_folder);
    if !source_path.exists() {
        return Err("Исходная папка не существует".to_string());
    }

    // Stop existing watcher
    {
        let mut watcher_guard = state.watcher.lock().map_err(|e| e.to_string())?;
        *watcher_guard = None;
    }

    let source_folder = config.source_folder.clone();
    let backup_folder = config.backup_folder.clone();
    let max_backups = config.max_backups;
    let compress = config.compress;
    let app_handle = app.clone();

    let last_event = Arc::new(Mutex::new(Instant::now() - Duration::from_secs(10)));
    let last_event_clone = Arc::clone(&last_event);

    let mut watcher = RecommendedWatcher::new(
        move |res: Result<Event, notify::Error>| {
            if let Ok(event) = res {
                let dominated = matches!(event.kind, 
                    notify::EventKind::Create(_) | 
                    notify::EventKind::Modify(_) | 
                    notify::EventKind::Remove(_)
                );

                if dominated {
                    let mut last = last_event_clone.lock().unwrap();
                    if last.elapsed() > Duration::from_secs(1) {
                        *last = Instant::now();
                        
                        let changed_file = event
                            .paths
                            .first()
                            .map(|p| p.to_string_lossy().to_string())
                            .unwrap_or_default();

                        let result = create_backup(
                            &source_folder,
                            &backup_folder,
                            &changed_file,
                            max_backups,
                            compress,
                        );

                        let _ = app_handle.emit("backup-created", result);
                    }
                }
            }
        },
        Config::default(),
    )
    .map_err(|e| e.to_string())?;

    watcher
        .watch(&source_path, RecursiveMode::Recursive)
        .map_err(|e| e.to_string())?;

    let mut watcher_guard = state.watcher.lock().map_err(|e| e.to_string())?;
    *watcher_guard = Some(watcher);

    Ok(())
}

#[tauri::command]
async fn stop_watching(state: State<'_, AppState>) -> Result<(), String> {
    let mut watcher_guard = state.watcher.lock().map_err(|e| e.to_string())?;
    *watcher_guard = None;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            let config_dir = app.path().app_config_dir().unwrap();
            std::fs::create_dir_all(&config_dir).ok();
            let config_path = config_dir.join("config.json");
            
            app.manage(AppState::new(config_path));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_config,
            save_config,
            select_folder,
            start_watching,
            stop_watching,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
