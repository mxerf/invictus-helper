# Invictus Backup Helper

[![Electron](https://img.shields.io/badge/Electron-28-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Windows desktop приложение для автоматического бэкапа папки при изменении файлов.

## ✨ Возможности

- **Мониторинг в реальном времени** — отслеживание изменений в выбранной папке
- **Автоматические бэкапы** — создание полного бэкапа при каждом изменении
- **Сжатие в ZIP** — опциональное сжатие бэкапов для экономии места
- **Ротация бэкапов** — автоматическое удаление старых бэкапов
- **Минималистичный UI** — компактный интерфейс с Fluent Design

## 📦 Установка

### Из релиза

Скачайте последнюю версию из [Releases](../../releases) и распакуйте архив.

### Из исходников

```bash
# Клонирование репозитория
git clone https://github.com/mxerf/invictus-helper.git
cd invictus-helper

# Установка зависимостей
npm install
# или
bun install
```

## 🚀 Разработка

```bash
# Запуск dev-сервера (Vite + Electron)
npm run dev

# В отдельном терминале — запуск Electron
npm start
```

## 🔨 Сборка

```bash
# Сборка Windows приложения
npm run dist:win
```

Готовый архив будет в папке `release/`.

## 📁 Структура проекта

```
invictus-helper/
├── src/
│   ├── main/              # Electron main process
│   │   ├── main.ts        # Основной процесс, file watcher, backup logic
│   │   └── preload.ts     # Preload script для IPC
│   └── renderer/          # React UI
│       ├── src/
│       │   ├── App.tsx    # Главный компонент
│       │   └── main.tsx   # Entry point
│       └── index.html
├── scripts/               # Build scripts
├── electron-builder.json  # Конфигурация сборки
└── package.json
```

## 🛠 Технологии

| Технология | Назначение |
|------------|------------|
| [Electron](https://www.electronjs.org/) | Desktop приложение |
| [React](https://react.dev/) | UI фреймворк |
| [Fluent UI](https://react.fluentui.dev/) | Компоненты интерфейса |
| [Vite](https://vitejs.dev/) | Сборка renderer |
| [Chokidar](https://github.com/paulmillr/chokidar) | File watcher |
| [Archiver](https://github.com/archiverjs/node-archiver) | ZIP сжатие |
| [electron-builder](https://www.electron.build/) | Сборка установщика |

## 📄 Лицензия

[MIT](LICENSE) © 2024
