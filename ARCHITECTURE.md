# ARCHITECTURE.md — Архитектура

## Общая схема

Текущая версия — статическое React-приложение:

```text
Browser
  ├─ React UI
  ├─ localStorage: profile, habits, logs, feedback, entertainment
  └─ fetch → api.rss2json.com → Google News RSS
```

Сборка выполняется Vite и публикуется как статический `dist/` через GitHub Pages.

## Слои

### UI

`src/components/` содержит функциональные плитки и общие состояния:

- `CalendarCard` — календарь, выбор даты, клавиатура и свайп;
- `HabitsCard` — привычки и история;
- `NewsFeed` — лента, состояния, реакции и объяснение рейтинга;
- `EntertainmentCard` — гороскоп, Таро, установка и кубик;
- `ErrorBoundary`, `NewsSkeleton`, `EmptyState`, `ErrorState` — устойчивость интерфейса.

### Состояние приложения

Основной store и его санитизация находятся в `src/App.tsx`.

```text
Store
  profile: name, birthDate, interests, avatar
  habits: Habit[]
  logs: date → habitId → boolean
  feedback: newsId → like | dislike
  tarot: date → card
  horoscope: date → text
  affirmations: date → text
  dice: date → number[]
```

Состояние загружается из `my-day-dashboard-v1`, проверяется по типам и лимитам, а затем сохраняется обратно. Выбранная дата хранится отдельно в `my-day-selected-day`; тема — в `my-day-theme`.

### Чистая бизнес-логика

`src/lib/` содержит функции, которые можно тестировать независимо от интерфейса:

- `astrology.ts` — возраст, знак зодиака и склонение;
- `dates.ts` — ISO-даты и календарные расчёты без UTC-сдвига;
- `habits.ts` — дневные итоги, ритм и серии;
- `newsRanking.ts` — совпадения интересов, веса и сортировка;
- `entertainment.ts` — гороскопы, колода, установки и кубик;
- `image.ts` — проверка, сжатие и безопасное хранение аватара.

## Поток новостей

1. `App.tsx` запрашивает Google News RSS через `api.rss2json.com`.
2. Ответ проверяется на корректный формат.
3. Небезопасные URL отбрасываются.
4. HTML-описания очищаются и выводятся как текст.
5. Дубликаты удаляются.
6. `newsRanking.ts` рассчитывает рейтинг:
   - совпадение интереса: `+6`;
   - свежесть: до `+3`;
   - «интересно»: `+4`;
   - «не интересно»: `−6`.
7. UI показывает причины и детализацию счёта.
8. При ошибке источник не заменяется вымышленными новостями — отображается retry.

## Персистентность и безопасность

`localStorage` удобен для тестового single-device сценария, но не является безопасным хранилищем секретов. Дата рождения, профиль, аватар и реакции доступны JavaScript-коду того же origin. Экспорт JSON также содержит пользовательские данные.

Текущие меры:

- типовая санитизация store;
- ограничения длины и количества записей;
- проверка дат и идентификаторов;
- проверка avatar data URL;
- разрешение только `http`/`https` ссылок;
- очистка входного HTML описаний;
- `noopener noreferrer` для внешних ссылок;
- `.env` и локальные конфиги исключены из Git.

## Тестирование

- `src/utils.test.ts` — чистая логика;
- `src/habits.test.ts` — расчёты привычек;
- `src/App.test.tsx` — UI, persistence, XSS/URL, адаптация, axe и сценарии;
- `src/test-setup.ts` — стабильный storage для Node/jsdom;
- `npm test` — 62 теста;
- `npm run build` — проверка TypeScript и Vite production bundle.

Для полноценного production следует дополнить текущие jsdom-проверки browser E2E/smoke-тестами и real-browser accessibility audit.

## Backend roadmap

Backend не нужен для текущего задания. Для production-сервиса рекомендуется добавить BFF/API:

```text
Browser → BFF/API → cached news providers
       ↕
   authenticated database
```

BFF должен выполнять кэширование RSS, rate limiting, мониторинг, серверную валидацию и не отправлять секреты в клиентский bundle. База данных нужна для аккаунтов, синхронизации и восстановления данных.
