# Invictus Backup Helper

[![Tauri](https://img.shields.io/badge/Tauri-2-FFC131?logo=tauri&logoColor=white)](https://tauri.app/)
[![Rust](https://img.shields.io/badge/Rust-1.75+-DEA584?logo=rust&logoColor=white)](https://www.rust-lang.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Windows desktop приложение для автоматического бэкапа папки при изменении файлов.

**Построено на Tauri** — быстрое, лёгкое и безопасное.

## ✨ Возможности

- **Мониторинг в реальном времени** — отслеживание изменений в выбранной папке
- **Автоматические бэкапы** — создание полного бэкапа при каждом изменении
- **Сжатие в ZIP** — опциональное сжатие бэкапов для экономии места
- **Ротация бэкапов** — автоматическое удаление старых бэкапов
- **Минималистичный UI** — компактный интерфейс с Fluent Design
- **Маленький размер** — ~5 MB вместо ~150 MB (Electron)

## 📦 Установка

### Из релиза

Скачайте последнюю версию из [Releases](../../releases) и установите.

### Из исходников

**Требования:**
- [Rust](https://rustup.rs/) 1.75+
- [Bun](https://bun.sh/) или Node.js 18+

```bash
# Клонирование репозитория
git clone https://github.com/mxerf/invictus-helper.git
cd invictus-helper

# Установка зависимостей
bun install
```

## 🚀 Разработка

```bash
# Запуск в режиме разработки
bun run dev
```

## 🔨 Сборка

```bash
# Сборка Windows приложения
bun run build
```

Готовый установщик будет в папке `src-tauri/target/release/bundle/`.

## 📁 Структура проекта

```
invictus-helper/
├── src/
│   └── renderer/          # React UI (Vite)
│       ├── src/
│       │   ├── App.tsx    # Главный компонент
│       │   └── main.tsx   # Entry point
│       └── index.html
├── src-tauri/             # Tauri backend (Rust)
│   ├── src/
│   │   ├── lib.rs         # Основная логика, file watcher, backup
│   │   └── main.rs        # Entry point
│   ├── Cargo.toml         # Rust зависимости
│   └── tauri.conf.json    # Конфигурация Tauri
└── package.json
```

## 🛠 Технологии

| Технология | Назначение |
|------------|------------|
| [Tauri](https://tauri.app/) | Desktop фреймворк |
| [Rust](https://www.rust-lang.org/) | Backend логика |
| [React](https://react.dev/) | UI фреймворк |
| [Fluent UI](https://react.fluentui.dev/) | Компоненты интерфейса |
| [Vite](https://vitejs.dev/) | Сборка frontend |
| [notify](https://crates.io/crates/notify) | File watcher (Rust) |
| [zip](https://crates.io/crates/zip) | ZIP сжатие (Rust) |

## 📄 Лицензия

[MIT](LICENSE) © 2026
