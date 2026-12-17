# Общая шахматная партия

Страницы `/chess/` и `/chess/musya/` собираются в обычный статический сайт. Worker проверяет ходы через chess.js и хранит историю в D1. Игроки видят доску сразу после загрузки страницы и получают обновления каждые 2,5 секунды, пока вкладка открыта и видима.

Имя сохраняется в cookie. Лимит применён к трём последовательным ходам **белых** от одного имени без учёта регистра. Игроки сами отвечают за честность при выборе имени. Муся ходит чёрными и вводит пароль на своей странице. Пароль остаётся в памяти вкладки до перезагрузки. При одновременных ходах принимается первый, который сохранился с текущей ревизией доски.

## Развёртывание

Из корня репозитория выполните команды ниже в авторизованном аккаунте Cloudflare. `npx wrangler login` откроет окно входа, если сессии ещё нет.

```sh
npx wrangler login
npx wrangler d1 create lucky-island-chess
cp chess-backend/wrangler.example.jsonc chess-backend/wrangler.jsonc
```

Запишите выданный идентификатор базы в `database_id`. В `SITE_ORIGIN` указан origin сайта GitHub Pages.

```sh
npx wrangler d1 execute lucky-island-chess --remote --config chess-backend/wrangler.jsonc --file chess-backend/schema.sql
npx wrangler deploy --config chess-backend/wrangler.jsonc
npx wrangler secret put BLACK_PASSWORD --config chess-backend/wrangler.jsonc
```

В последней команде введите длинный случайный пароль для Муси. Храните его как секрет Worker. Адрес Worker из вывода `deploy` добавьте в **Settings → Secrets and variables → Actions → Variables** репозитория как `PUBLIC_CHESS_API_URL`. При следующей сборке GitHub Pages подставит его в страницу.

Ссылка для команды соответствует `/chess/`, для Муси - `/chess/musya/` относительно корня сайта. Для быстрой проверки откройте обе страницы, войдите под разными именами, сделайте ход белыми, затем чёрными и обновите одну вкладку. История должна совпасть на обеих страницах.

## Локальный запуск

Скопируйте пример конфигурации как описано выше. Для локальной базы подставьте любой UUID, а в `vars.DEV_ORIGINS` укажите `http://localhost:4321,http://127.0.0.1:4321`. Создайте `chess-backend/.dev.vars` со строкой `BLACK_PASSWORD=локальный-тестовый-пароль`.

```sh
npx wrangler d1 execute lucky-island-chess --local --config chess-backend/wrangler.jsonc --file chess-backend/schema.sql
npx wrangler dev --config chess-backend/wrangler.jsonc
```

В другой вкладке терминала запустите `npm run dev` и откройте `http://localhost:4321/lucky-island-game/chess/`.
