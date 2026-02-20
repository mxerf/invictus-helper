# Invictus Backup Helper

Windows desktop приложение для автоматического бэкапа папки при изменении файлов.

## Возможности

- Отслеживание изменений в выбранной папке
- Автоматическое создание полного бэкапа при каждом изменении
- Простой UI для выбора исходной папки и папки для бэкапов
- История созданных бэкапов

## Установка

```bash
npm install
```

## Разработка

Запуск в режиме разработки:

```bash
npm run dev
```

Затем в отдельном терминале:

```bash
npm start
```

## Сборка

Сборка Windows приложения (.exe):

```bash
npm run dist:win
```

Готовый установщик будет в папке `release/`.

## Структура проекта

```
src/
├── main/           # Electron main process
│   ├── main.ts     # Основной процесс, file watcher, backup logic
│   └── preload.ts  # Preload script для IPC
└── renderer/       # React UI
    ├── src/
    │   ├── App.tsx
    │   └── main.tsx
    └── index.html
```

## Технологии

- **Electron** — desktop приложение
- **React** — UI
- **Vite** — сборка renderer
- **Chokidar** — file watcher
- **electron-builder** — сборка установщика
