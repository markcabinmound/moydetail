# МойДетейл — сайт и Telegram мини-апп

Демо для детейлинг-центра «МойДетейл» (Detailing Wash), Нижнекамск, Южная улица, 5в.
Все факты, цены и отзывы — из карточки 2ГИС (обновлено 7 декабря 2026). Фото — из галереи владельца в 2ГИС, видео полировки — из Telegram-канала центра (t.me/detailingwash).

- Сайт: https://markcabinmound.github.io/moydetail/
- Мини-апп: https://markcabinmound.github.io/moydetail/app/ (в Telegram: @moydetaill_nk_bot)

## Как связаны сайт и мини-апп
- Один каталог и прайс (`src/data.js`) и одна логика записи (`src/booking.js`).
- Выбранный на сайте тип авто и услуга передаются в мини-апп (`?s=d2-cross` / `startapp`).
- Заявки с сайта и из мини-аппа уходят в одного бота (`bot/worker.js`, Cloudflare Workers) и приходят администратору в Telegram.
- «Мои записи» общие: сайт и мини-апп на одном домене и делят localStorage.
- Если бот недоступен, заявка отправляется в WhatsApp центра готовым текстом.

## Разработка
```
npm i
npm run dev      # http://localhost:5180/moydetail/
npm run build
```

## Бот
`bot/` — Cloudflare Worker. Секреты задаются через `wrangler secret put` (BOT_TOKEN, ADMIN_CODE, WEBHOOK_SECRET), в репозитории их нет.
Чтобы получать заявки, администратор пишет боту `/admin <код>`.
