# Генераторы кода из контракта: openapi-typescript для фронтенда и oapi-codegen для бэкенда

> Отменено ADR 0007 в части генератора для фронтенда (заменён на Orval).

Фронтенд получает типы и клиент через `openapi-typescript` и `openapi-fetch`, бэкенд - через `oapi-codegen` (std-http-server + strict-server). Исследование (#10) рекомендовало `@hey-api/openapi-ts` для фронтенда, но он не работает с TypeScript 7, который стоит в проекте. Понижать TypeScript ради генератора не стали, поэтому выбран `openapi-typescript` 7.13.0 с `openapi-fetch`. Это меняет ADR 0005, где раньше был указан `@hey-api/openapi-ts`: решение о расположении контракта и коммите сгенерированного кода остаётся в 0005.
