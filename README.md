# shop

Интернет-магазин стройматериалов и отделки с примеркой в 2D / 3D / сверху. Русский и узбекский, цены в сумах.
План и решения — [PLAN.md](PLAN.md).

- Прод: https://shop-uz-store.vercel.app (Vercel, каждый push в `main` публикует сайт)

## Стек

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · next-intl (`/ru`, `/uz`) · Drizzle ORM ·
PGlite локально → Neon на проде · Better Auth (email + пароль, роли buyer / seller / admin).

## Запуск локально

```bash
pnpm install
cp .env.example .env.local   # заполнить BETTER_AUTH_SECRET и ADMIN_PATH
pnpm dev                     # http://localhost:5290
```

База создаётся сама при первом запуске: файлы в `.data/pglite`, миграции из `drizzle/`, демо-товары.
Ничего ставить не нужно — PGlite это Postgres в WebAssembly.

## Команды

| Команда | Что делает |
|---|---|
| `pnpm dev` | dev-сервер на порту 5290 |
| `pnpm build` | боевая сборка |
| `pnpm test` | тесты (Vitest) |
| `pnpm i18n:check` | одинаковые ли ключи в `messages/ru.json` и `messages/uz.json` |
| `pnpm db:generate` | новая миграция после правки `src/db/schema.ts` |
| `pnpm db:migrate` | применить миграции (PGlite или Neon по `DATABASE_URL`) |
| `pnpm db:seed` | демо-данные в пустую базу |
| `pnpm db:reset` | удалить локальную базу |
| `pnpm admin:create <email>` | сделать зарегистрированного пользователя администратором |
| `pnpm role:set <email> <buyer\|seller\|admin>` | выдать роль |

> Команды `db:*`, `admin:create`, `role:set` запускайте при остановленном `pnpm dev`: локальную базу открывает только один процесс.

## Роли и админка

- Регистрация всегда создаёт покупателя; роль из запроса игнорируется.
- Продавец (менеджер магазина) — `/seller`.
- Админка открывается по секретному пути `/<язык>/<ADMIN_PATH>` и только для роли `admin`; всем остальным — 404.

## База на Vercel

Пока `DATABASE_URL` не задан, на Vercel работает временная демо-база в `/tmp`: она сбрасывается при перезапуске функции. Постоянная база — Neon (этап 6 плана).
