# AGENTS.md

Сервис бронирования календаря (учебный проект Хекслета). Продуктовые правила и API описаны в `README.md`, читайте его перед изменением логики.

## Структура

- `backend/` — Go-модуль (`go.mod` лежит здесь, а не в корне). Маршруты собираются в `newMux()` (`main.go`), обработчики и правила вынесены в отдельные файлы `backend/`. Сервер на `:8080`, `GET /api/health`.
- `frontend/` — Vite + React + TypeScript (шаблон `yarn create vite --template react-ts`). Сервер разработки на `:5173`.
- `mise.toml` — инструменты, задачи и daemons. `hk.pkl` — конфиг git-хуков.
- `.github/workflows/hexlet-check.yml` — сгенерирован Хекслетом, не редактируйте, не удаляйте и не переименовывайте (см. README).

## Команды

- Все проверки: `mise run check` (запускает `contract-check` с повторной генерацией контракта, `lint`, `typecheck`, `test`, `smoke`, `e2e`). Для `e2e` нужны `OWNER_LOGIN` и `OWNER_PASSWORD` и свободные порты 8080 и 5173 (перед запуском остановите `mise daemons stop --all`). На каждый push в GitHub тот же набор запускает workflow `.github/workflows/check.yml`.
- По отдельности: `mise run lint`, `mise run typecheck`, `mise run test`, `mise run smoke`, `mise run e2e`, `mise run contract-check`, `mise run contract:generate`.
- Один Go-тест: `mise exec -- go -C backend test ./... -run TestName`.
- Frontend: из `frontend/` командами `mise exec -- yarn <script>` (`dev`, `build`, `lint`, `preview`). Из корня `yarn` запускает Yarn 1.22 (в корне нет `packageManager`), поэтому не используйте `yarn --cwd frontend`.
- Установка зависимостей и изменение `yarn.lock`: только из `frontend/` через Yarn 4 (`cd frontend; mise exec -- yarn install`). Из корня `yarn --cwd frontend install` запускает Yarn 1 и переписывает lockfile в формат v1, теряя запись workspace.
- При установке Yarn 4.19 дописывает в `frontend/.yarnrc.yml` `approvedGitRepositories: "**"`, `enableScripts: true`, `npmMinimalAgeGate: 0`. Эти строки не нужны: откатывайте файл (`git checkout -- frontend/.yarnrc.yml`) перед коммитом.
- Фронтенд-тесты: `mise run test` (vitest + Testing Library, окружение jsdom, см. `frontend/vite.config.ts`). Тесты рендерят `App` внутри `MantineProvider`, как в `main.tsx`.
- Дымовой тест бэкенда: `backend/smoke_test.go`.
- Контракт API: `contract/main.tsp` (TypeSpec). Генерируемые файлы: `contract/tsp-output/@typespec/openapi3/openapi.yaml`, `backend/api/api.gen.go`, `frontend/src/api/generated.ts`. Они создаются из TypeSpec командой `mise run contract:generate` и их не нужно править вручную; после правки контракта запустите генерацию и закоммитьте результат. `mise run check` включает `contract-check`, который падает при расхождении.

## Инструменты и окружение

- Всё ставится через mise. Версии: Node 24, Go latest, Yarn 4.19.0 (зафиксирован в `frontend/package.json` через `packageManager`), pitchfork 2.38.0.
- Yarn 4 работает в режиме `nodeLinker: node-modules` (см. `frontend/.yarnrc.yml`). Не переключайте на PnP: без него ломается TypeScript (`vite/client`, `node`).
- Go берётся из mise. Раньше системная Go 1.26.5 (`C:\Program Files\Go\bin`) стояла в PATH, и сборка падала с `version "go1.27.5" does not match go tool version "go1.26.5"`. Путь удалён из PATH. Если ошибка снова появится, проверьте `(Get-Command go).Source`. Go-команды в задачах и хуках всё равно вызываются через `mise exec -- ...`.
- Сессия, открытая до изменения PATH, может сохранить старый PATH. Тогда задачи падают так же. Перезапустите терминал.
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

- Работа ведётся в ветке `main`. Реализация спеки (issue #14) ведётся в интеграционной ветке `spec/booking-calendar`: тикеты сливаются в неё по одному, а в `main` она попадает целиком через PR.
- Коммиты оформляются по Conventional Commits: `type(scope): description` (scope необязателен), например `feat(backend): add booking endpoint`, `chore(mise): pin pitchfork`.
- Коммит реализации, который закрывает тикет, ссылается на его номер в конце заголовка, например `feat: запись на свободный слот (#19)`.
- Каждый push в любую ветку запускает `hexlet-check` (`on.push`), он проверяет проект по секрету `HEXLET_ID`.

## Agent skills

### Issue tracker

Issues tracked in GitHub (`AlexandraYA/ai-for-developers-project-386`), via `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Standard labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
