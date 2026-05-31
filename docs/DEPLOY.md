# Деплой pinna.pro — Runbook

## Платформа

- Хостинг: **reg.ru VPS** (Ubuntu)
- Веб-сервер: **Caddy** (reverse proxy → localhost:3000)
- Процесс-менеджер: **PM2**
- БД: **PostgreSQL** на том же сервере
- Ветка деплоя: `main`
- Приложение живёт в: `/var/www/pinna`

---

## 1. Переменные окружения

Файл: `/var/www/pinna/.env.local` (не в git, только на сервере).

```env
# База данных
DATABASE_URL=postgresql://<user>:<pass>@localhost:5432/pinna_prod

# Auth.js
AUTH_SECRET=<openssl rand -base64 32>
NEXTAUTH_URL=https://pinna.pro

# Anthropic
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_MODEL=claude-sonnet-4-6
ANTHROPIC_HAIKU_MODEL=claude-haiku-4-5-20251001

# ЮKassa (добавить после получения ключей)
YOOKASSA_SHOP_ID=
YOOKASSA_SECRET_KEY=
YOOKASSA_WEBHOOK_SECRET=

# Pusher (опционально — без него realtime выключен)
PUSHER_APP_ID=
PUSHER_KEY=
PUSHER_SECRET=
PUSHER_CLUSTER=
NEXT_PUBLIC_PUSHER_KEY=
NEXT_PUBLIC_PUSHER_CLUSTER=

# Resend (опционально — без него инвайты работают без email)
RESEND_API_KEY=

# Приложение
NEXT_PUBLIC_APP_URL=https://pinna.pro
NODE_ENV=production
PORT=3000
```

---

## 2. Первоначальная настройка сервера

Выполняется один раз при первом деплое.

```bash
# На сервере
ssh root@<vps-ip>

# Node 22
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs

# PM2
npm i -g pm2

# Репозиторий
mkdir -p /var/www/pinna
cd /var/www/pinna
git clone <repo-url> .

# .env.local — создать вручную (шаблон выше)
nano .env.local
```

### Caddy (`/etc/caddy/Caddyfile`)

```
pinna.pro {
    reverse_proxy localhost:3000
}
```

```bash
systemctl reload caddy
```

### PM2 ecosystem (`/var/www/pinna/ecosystem.config.js`)

```js
module.exports = {
  apps: [{
    name: "pinna",
    script: "node",
    args: ".next/standalone/server.js",
    cwd: "/var/www/pinna",
    env: { PORT: 3000, NODE_ENV: "production" },
    max_memory_restart: "512M",
  }],
};
```

```bash
pm2 start ecosystem.config.js
pm2 save
pm2 startup  # следовать инструкции в выводе
```

---

## 3. Процедура деплоя (каждый релиз)

### Шаг 1 — Бэкап

```bash
ssh root@<vps-ip>

# Дамп БД
BACKUP_TAG=$(date +%Y%m%d_%H%M%S)
pg_dump -U <db-user> pinna_prod > /var/backups/pinna/db_${BACKUP_TAG}.sql

# Копия .env
cp /var/www/pinna/.env.local /var/backups/pinna/env_${BACKUP_TAG}.bak

# Зафиксировать тег текущего коммита для отката
cd /var/www/pinna
PREV_COMMIT=$(git rev-parse HEAD)
echo "Предыдущий коммит: $PREV_COMMIT"
```

### Шаг 2 — Обновление кода и зависимостей

```bash
cd /var/www/pinna
git pull origin main
npm ci --omit=dev
```

### Шаг 3 — Миграции и генерация клиента

```bash
npx prisma migrate deploy   # только pending-миграции, данные не трогает
npx prisma generate
```

### Шаг 4 — Сборка

```bash
npm run build
```

### Шаг 5 — Перезапуск

```bash
pm2 reload pinna
```

> `reload` делает zero-downtime перезапуск (новый процесс стартует до убийства старого).

### Шаг 6 — Smoke-тест

```bash
# HTTP 200 на главной
curl -o /dev/null -s -w "%{http_code}" https://pinna.pro/

# AI-статус (должен вернуть JSON с моделью и лимитами)
curl -s https://pinna.pro/api/ai/status | jq .

# Health Next.js
curl -o /dev/null -s -w "%{http_code}" https://pinna.pro/api/auth/session
```

Дополнительно вручную:
- Открыть `https://pinna.pro/boards` → существующие доски видны
- Открыть любую доску → карточки на месте
- Открыть AI-панель → не падает с 500

---

## 4. Грандфайеринг (один раз)

**Запустить один раз после первого деплоя**, до публичного анонса платных тарифов.

```bash
cd /var/www/pinna

# Dry-run — только посмотреть список пользователей
DRY_RUN=1 npx tsx scripts/grandfather-premium.ts

# Реальный прогон (убедиться, что dry-run выглядел корректно)
npx tsx scripts/grandfather-premium.ts
```

Скрипт идемпотентен — безопасно повторить. Пожизненные подписки (GRANDFATHERED/WHITELIST) не перезаписываются.

`CUTOFF_DATE` по умолчанию `2026-06-01T00:00:00Z`. Изменить:

```bash
CUTOFF_DATE=2026-07-01 npx tsx scripts/grandfather-premium.ts
```

---

## 5. Добавить первого ADMIN

```bash
psql -U <db-user> pinna_prod
```

```sql
UPDATE "User" SET role = 'ADMIN' WHERE email = 'a.petrun.2006@gmail.com';
-- Проверить:
SELECT id, email, role FROM "User" WHERE email = 'a.petrun.2006@gmail.com';
```

После этого `/admin/whitelist` становится доступен.

---

## 6. Откат

### Быстрый откат кода (без деструктивных миграций)

```bash
cd /var/www/pinna
git checkout $PREV_COMMIT   # коммит из Шага 1
npm ci --omit=dev
npm run build
pm2 reload pinna
```

### Полный откат с восстановлением БД

Нужен если миграция изменила/удалила данные.

```bash
# Остановить приложение
pm2 stop pinna

# Восстановить БД из дампа
psql -U <db-user> -c "DROP DATABASE pinna_prod;"
psql -U <db-user> -c "CREATE DATABASE pinna_prod;"
psql -U <db-user> pinna_prod < /var/backups/pinna/db_${BACKUP_TAG}.sql

# Восстановить .env если нужно
cp /var/backups/pinna/env_${BACKUP_TAG}.bak /var/www/pinna/.env.local

# Откатить код
cd /var/www/pinna
git checkout $PREV_COMMIT
npm ci --omit=dev
npm run build

pm2 start pinna
```

> Additive-миграции (только ADD COLUMN / CREATE TABLE) безопасны для отката кода без восстановления БД — лишние колонки новое старое приложение просто не использует.

---

## 7. Миграции схемы (будущие обновления)

Схема Prisma — additive. Не удалять поля в продакшне без предварительного шага «сделать nullable».

```bash
# Локально создать миграцию
npx prisma migrate dev --name <название>

# На проде — часть стандартного деплоя (Шаг 3)
npx prisma migrate deploy
```

---

## 8. Мониторинг

```bash
# Логи приложения
pm2 logs pinna --lines 100

# В реальном времени
pm2 logs pinna

# Статус процесса
pm2 status

# Системные ресурсы
pm2 monit
```

Ошибки 500 ищи в `pm2 logs pinna` по строке `Error` или `Unhandled`.

---

## 9. ЮKassa: подключение после модерации

1. Получить `SHOP_ID` и `SECRET_KEY` в личном кабинете ЮKassa
2. Добавить в `/var/www/pinna/.env.local`
3. Настроить webhook URL в ЮKassa: `https://pinna.pro/api/webhooks/yookassa`
4. Взять `YOOKASSA_WEBHOOK_SECRET` из интерфейса ЮKassa, добавить в `.env.local`
5. `pm2 reload pinna` — переменные читаются при старте процесса

---

## 10. Юридические страницы (требование ЮKassa)

Должны быть живыми на проде до начала модерации:

- `/legal/privacy` — Политика конфиденциальности
- `/legal/terms` — Условия использования
- `/legal/refund` — Политика возврата

---

## 11. Чеклист перед публичным запуском

- [ ] `AUTH_SECRET` задан (не дефолтный), `NEXTAUTH_URL=https://pinna.pro`
- [ ] Бэкап-директория `/var/backups/pinna/` существует и доступна для записи
- [ ] Caddy работает, HTTPS-сертификат получен
- [ ] PM2 startup настроен (`pm2 startup` + `pm2 save`)
- [ ] Dry-run grandfather-скрипта прошёл чисто
- [ ] Грандфайеринг запущен (реальный прогон)
- [ ] Первый ADMIN назначен через SQL
- [ ] Smoke-тест пройден: `/`, `/boards`, `/api/ai/status`
- [ ] Юридические страницы живые
- [ ] ЮKassa webhook настроен и проверен тестовым платежом
