# TypeSpec-тулчейн: OpenAPI и генерация кода для Go-бэкенда и TS-фронтенда

Тикет: #10. Решение: ADR 0004 (`docs/adr/0004-typespec-contract.md`), контракт описываем в TypeSpec, OpenAPI и код генерируем из него.

Дата исследования: 2026-12-14. Версии взяты из npm registry (`dist-tags.latest`) и proxy.golang.org / `mise latest`.

## Короткий ответ

Официального TypeSpec-эмиттера, который генерирует **Go-сервер** (интерфейсы, маршруты, типы), нет. Официальный Go-эмиттер `@azure-tools/typespec-go` генерирует Azure-style **клиентские SDK** с зависимостями на Azure core; для учебного бэкенда на `net/http` он не подходит.

Рекомендуемая цепочка:

1. **TypeSpec-компилятор + `@typespec/openapi3`** → один OpenAPI-файл (`tsp-output/.../openapi.yaml`). Это единственный источник правды.
2. **Go-бэкенд:** `oapi-codegen` (CLI) читает OpenAPI и генерирует типы моделей и серверный интерфейс для `net/http` (`std-http-server`) с режимом `strict-server`.
3. **TS-фронтенд:** `@hey-api/openapi-ts` генерирует типы и клиент (или `openapi-typescript` + `openapi-fetch`, см. ограничения).

## Рекомендуемый набор пакетов

| Назначение | Пакет | Последняя версия | Engines / совместимость |
| --- | --- | --- | --- |
| Компилятор | `@typespec/compiler` | 1.19.0 | `node >=22.0.0` (Node 24 подходит) |
| HTTP-декораторы | `@typespec/http` | 1.19.0 | peer compiler `^1.19.0` |
| REST-декораторы | `@typespec/rest` | 0.89.0 | `node >=22.0.0`; версия 0.x, отдельная линейка от `http`/`openapi3` 1.19 |
| Версионирование (если нужно) | `@typespec/versioning` | 0.89.0 | `node >=22.0.0` |
| Эмиттер OpenAPI | `@typespec/openapi3` | 1.19.0 | `node >=22.0.0`; peer на `@typespec/http ^1.19.0`, `@typespec/openapi ^1.19.0`, `@typespec/json-schema ^1.19.0` и др. |
| Go: генерация сервера/моделей | `oapi-codegen` (`github.com/oapi-codegen/oapi-codegen/v2`) | v2.9.0 | Требует Go 1.26+; генерируемый код тоже требует Go 1.26+ (`github.com/oapi-codegen/runtime`). Go latest в mise = 1.27.5, совместимо |
| TS: типы и клиент | `@hey-api/openapi-ts` | 0.99.0 | `node >=22.18.0`; peer `typescript >=5.5.3` |
| TS: только типы (альтернатива) | `openapi-typescript` | 7.13.0 | Пакет в режиме поддержки (maintenance mode, см. ниже) |
| TS: runtime-клиент (альтернатива) | `openapi-fetch` | 0.17.0 | peer `typescript ^5.x` |

Установка (только для справки, в рабочую копию в рамках этого тикета не ставилась):

```sh
# frontend/ (Yarn 4, nodeLinker node-modules)
yarn add -D @typespec/compiler@^1.19.0 @typespec/http@^1.19.0 @typespec/rest@^0.89.0 @typespec/openapi3@^1.19.0
yarn add -D @hey-api/openapi-ts@^0.99.0
```

Для TypeSpec-источника контракта удобнее отдельная папка (например `contract/`) с `package.json`, а не `frontend/`, чтобы компилятор и генераторы не тянули Node-зависимости во фронтенд. Это предложение, решение за основной сессией.

Go-часть: `oapi-codegen` ставится как tool через `go get -tool github.com/oapi-codegen/oapi-codegen/v2/cmd/oapi-codegen@v2.9.0` (в `backend/go.mod`), вызов через `//go:generate go tool oapi-codegen -config ... ../contract/openapi.yaml`. Версия `go.mod` при этом меняется, поэтому это делать только после решения основной сессии.

## Совместимость с окружением (mise.toml)

- **Node 24:** `@typespec/compiler` и `@typespec/openapi3` требуют Node >=22, подходят. `@hey-api/openapi-ts` требует Node >=22.18, подходит. `@azure-tools/typespec-go` и `@azure-tools/typespec-ts` тоже >=22 (там, где указано).
- **Go latest (mise: 1.27.5):** `oapi-codegen` v2.9.0 требует Go 1.26+, подходит. Важно: версия Go в `mise.toml` (`go = "latest"`) и в AGENTS.md (`go1.27.5`); генератор не привязан к конкретной минорной версии сверх 1.26.
- **Yarn 4.19.0:** `@hey-api/openapi-ts` и `openapi-fetch` ставятся обычными npm-пакетами; при `nodeLinker: node-modules` проблем с TypeScript (`vite/client`, `node`) быть не должно, но это не проверялось установкой.
- **Windows:** `oapi-codegen` и `tsp` — обычные бинарники/Node-пакеты. Пути с `\` в `go:generate` и `tsp compile` стоит проверить, это не проверено.

## Известные ограничения

1. **OpenAPI-версия.** `@typespec/openapi3` по умолчанию эмитит OpenAPI 3.0.0 (опция `openapi-versions`, по умолчанию `["3.0.0"]`). 3.0.0 поддерживают и `oapi-codegen`, и `@hey-api/openapi-ts`. Для 3.1 нужна явная опция, перед этим проверить поддержку в генераторе.
2. **Нет серверного Go-эмиттера от TypeSpec.** Go-интерфейсы сервера берутся через OpenAPI → `oapi-codegen`, а не напрямую из TypeSpec. Это промежуточный шаг, который нужно поддерживать вручную (пути, `operationId`).
3. **`@azure-tools/typespec-go`** генерирует Azure SDK-клиенты (зависит от `@azure-tools/typespec-azure-core` и `@azure-tools/typespec-client-generator-core`). Для net/http-сервера не подходит, и тянет большой набор Azure-зависимостей.
4. **`@typespec/http-server-javascript`** в состоянии `0.58.0-alpha.9`. Не стабильный, для этого проекта не нужен.
5. **`openapi-typescript`** объявлен в README как пакет в режиме поддержки («maintenance mode, no longer receiving future updates»). Опубликованные версии работают, но новых функций не будет. Для новых проектов предпочтительнее `@hey-api/openapi-ts` (активный) или `openapi-typescript` только если нужны именно типы и минимальный размер.
6. **`@typespec/openapi3` 1.19.0 и `@typespec/rest` 0.89.0** имеют разные мажоры. Это нормально (`rest`/`versioning` ещё 0.x), но при установке надо ставить согласованные peer-версии, иначе компилятор выдаст конфликт.
7. **`oapi-codegen` и `strict-server`** требуют, чтобы вместе с strict-server был включён один из серверов (например `std-http-server`). Иначе генерация не скомпилируется.
8. **Hexlet-workflow** (`.github/workflows/hexlet-check.yml`) не трогаем. Добавление генерации в `mise run check` или hk-хуки — отдельное решение.

## Открытые вопросы для основной сессии

- Где хранить TypeSpec-исходники: `contract/` в корне или внутри `backend/`/`frontend/`.
- Коммитить ли сгенерированный OpenAPI и генерируемый Go/TS-код (AGENTS.md: вопрос не решён, см. `oapi-codegen` FAQ «Should I commit the generated code?»).
- Выбор TS-клиента: `@hey-api/openapi-ts` (типы + клиент) против `openapi-typescript` + `openapi-fetch`.

## Источники

Первоисточники, по которым сделаны выводы:

- npm registry, `@typespec/compiler`: версия 1.19.0, `engines: {"node":">=22.0.0"}`. https://registry.npmjs.org/@typespec/compiler
- npm registry, `@typespec/openapi3` 1.19.0: peerDependencies. https://registry.npmjs.org/@typespec/openapi3/1.19.0
- npm registry, `@typespec/rest` и `@typespec/versioning` latest 0.89.0, `engines >=22`. https://registry.npmjs.org/@typespec/rest
- npm registry, `@typespec/http-server-javascript` latest `0.58.0-alpha.9`. https://registry.npmjs.org/@typespec/http-server-javascript
- npm registry, `@azure-tools/typespec-go` latest 0.20.0, `engines >=22`, dependencies на Azure core. https://registry.npmjs.org/@azure-tools/typespec-go
- npm registry, `@azure-tools/typespec-ts` latest 0.58.2. https://registry.npmjs.org/@azure-tools/typespec-ts
- npm registry, `@hey-api/openapi-ts` latest 0.99.0, `engines >=22.18.0`, peer typescript `>=5.5.3`. https://registry.npmjs.org/@hey-api/openapi-ts
- npm registry, `openapi-typescript` latest 7.13.0. https://registry.npmjs.org/openapi-typescript
- npm registry, `openapi-fetch` latest 0.17.0, peer typescript `^5.x`. https://registry.npmjs.org/openapi-fetch
- GitHub API, `microsoft/typespec` latest release `typespec-stable@1.19.0`. https://api.github.com/repos/microsoft/typespec/releases/latest
- TypeSpec README (установка, пример TypeSpec → OpenAPI 3.0, список пакетов). https://raw.githubusercontent.com/microsoft/typespec/main/README.md
- TypeSpec `@typespec/openapi3` README (опции `openapi-versions`, `file-type`, `operation-id-strategy`, по умолчанию 3.0.0). https://raw.githubusercontent.com/microsoft/typespec/main/packages/openapi3/README.md
- `@azure-tools/typespec-go` README (опции эмиттера, назначение: Go SDK). https://raw.githubusercontent.com/Azure/typespec-azure/main/packages/typespec-go/README.md
- oapi-codegen README (Go 1.26+, поддерживаемые серверы, `std-http-server`, `strict-server`, `go tool`-установка, FAQ о коммите сгенерированного кода). https://raw.githubusercontent.com/oapi-codegen/oapi-codegen/main/README.md
- Go proxy / Go-версия: `oapi-codegen/v2` v2.9.0 (https://proxy.golang.org/github.com/oapi-codegen/oapi-codegen/v2/@latest); Go latest в mise: `mise latest go` = 1.27.5.
- openapi-typescript README (статус maintenance mode). https://raw.githubusercontent.com/openapi-ts/openapi-typescript/main/README.md

Не удалось открыть (403/404/SSL при запросе из среды исследования): страницы `typespec.io/docs/getting-started/install`, сам `npmjs.com/package/...` (HTML), `go.dev/dl` (SSL), часть npm-запросов для `@typespec/http-client-javascript` (404: пакета с таким именем нет, есть `@typespec/http-client`/`http-client-js`). Версии, которые помечены здесь как «latest», взяты из registry JSON, а не из HTML-страниц.

## Что не проверено

- Установкой и запуском генерации (`tsp compile`, `oapi-codegen`, `@hey-api/openapi-ts`) на Windows и Node 24 в рабочей копии. Не делалось по требованию задачи (не ставить зависимости).
- Совместимость `@typespec/rest` 0.89.0 и `@typespec/http` 1.19.0 в одном проекте через peer-зависимости. Проверено только по метаданным npm.
- Поведение `oapi-codegen` `strict-server` на конкретном OpenAPI из TypeSpec (возможны особенности `operationId`, `$ref`).
