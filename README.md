# shop

Новый проект. Что именно строим — ещё не решено; пока здесь каркас и страница-заглушка.

## Запуск локально

```bash
node server.mjs
```

Откроется на http://localhost:5290. Сервер раздаёт `public/` и вызывает функции из `api/` так же, как Vercel.

## Деплой

- Боевой сайт — Vercel: каждый push в `main` публикует автоматически.
- Демо — GitHub Pages (workflow `.github/workflows/pages.yml`).
