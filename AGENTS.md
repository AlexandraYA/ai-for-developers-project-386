# AGENTS.md

Сервис бронирования календаря (учебный проект Хекслета). Продуктовые правила и API описаны в `README.md`, читайте его перед изменением логики.

## Структура

- `backend/` — Go-модуль (`go.mod` лежит здесь, а не в корне). Один `main.go`: маршруты в `newMux()`, сервер на `:8080`, `GET /api/health`.
- `frontend/` — Vite + React + TypeScript (шаблон `yarn create vite --template react-ts`). Сервер разработки на `:5173`.
- `mise.toml` — инструменты, задачи и daemons. `hk.pkl` — конфиг git-хуков.
- `.github/workflows/hexlet-check.yml` — сгенерирован Хекслетом, не редактируйте, не удаляйте и не переименовывайте (см. README).

## Команды

- Все проверки: `mise run check` (запускает `lint`, `typecheck`, `smoke`).
- По отдельности: `mise run lint`, `mise run typecheck`, `mise run smoke`.
- Один Go-тест: `mise exec -- go -C backend test ./... -run TestName`.
- Frontend: `yarn --cwd frontend <script>` (`dev`, `build`, `lint`, `preview`). Установка: `yarn --cwd frontend install`.
- Фронтенд-тестов нет; дымовой тест только у бэкенда (`backend/smoke_test.go`).

## Инструменты и окружение

- Всё ставится через mise. Версии: Node 24, Go latest, Yarn 4.19.0 (зафиксирован в `frontend/package.json` через `packageManager`), pitchfork 2.38.0.
- Yarn 4 работает в режиме `nodeLinker: node-modules` (см. `frontend/.yarnrc.yml`). Не переключайте на PnP: без него ломается TypeScript (`vite/client`, `node`).
- На этой машине в PATH стоит системная Go 1.26.5 (`C:\Program Files\Go`), а `GOROOT` от mise — 1.27.5. Без `mise exec --` сборка Go падает с `version "go1.27.5" does not match go tool version "go1.26.5"`. Поэтому все Go-команды в задачах, хуках и daemons вызываются как `mise exec -- go ...`.
- Используйте `yarn` из mise, а не `corepack yarn`.

## Daemons (pitchfork)

- Включено через `[settings] experimental = true` в `mise.toml`.
- `mise daemons start` ждёт готовности портов и не возвращает управление. Не ждите его завершения: запускайте daemon по одному, проверяйте `mise daemons status` и `mise daemons logs <name>`.
- После `mise daemons stop` pitchfork может показать «failed (exit code 1)». Логи до остановки без ошибок, так что это, вероятно, код завершения процесса, но не подтверждено.
- На Windows команды daemons выполняются через `cmd /C`, поэтому `exec` не используется.

## Git-хуки (hk)

- `hk install` уже выполнен: pre-commit запускает `go_fmt`, `go_vet`, `tsc`, `oxlint`, `actionlint`. Ручная проверка: `mise exec -- hk check --all`.
- Шаги `go_fmt`, `go_vet`, `tsc`, `oxlint` написаны вручную в `hk.pkl`: встроенный `go_fmt` рассчитан на `sh`, а hk на Windows запускает шаги через `cmd`.
- `zizmor` намеренно не подключён: он находит проблемы в `hexlet-check.yml` (непиннутые action, широкие `permissions`). Если его вернуть, сначала исправьте workflow.

## Ветка и коммиты

- Работа ведётся в ветке `setcarcas`. Ветка пока не запушена.
- Коммиты оформляются по Conventional Commits: `type(scope): description`, например `feat(backend): add booking endpoint`, `chore(mise): pin pitchfork`.
- Каждый push в любую ветку запускает `hexlet-check` (`on.push`), он проверяет проект по секрету `HEXLET_ID`.
