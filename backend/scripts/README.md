# Payment Testing Scripts

Скрипты для тестирования платежей без траты денег.

## Автоматическое завершение платежей

### Использование

Завершить все недавние PENDING платежи (за последний час):
```bash
npm run complete-payments
```

Завершить конкретный платеж по ID:
```bash
npm run complete-payments <paymentId>
```

### Что делает скрипт

1. ✅ Находит PENDING/PROCESSING платежи
2. ✅ Обновляет статус платежа на COMPLETED
3. ✅ Создает транзакцию CAPTURE
4. ✅ Обновляет статус заказа на CONFIRMED
5. ✅ Создает запись в истории статусов заказа
6. ✅ Создает webhook event для отслеживания

### Примеры

```bash
# Показать все недавние pending платежи и завершить их
npm run complete-payments

# Завершить конкретный платеж
npm run complete-payments 4888fe36-2cca-4ad4-83aa-f70ea93e56e8

# Прямой вызов через ts-node
npx ts-node scripts/complete-pending-payment.ts

# С конкретным ID
npx ts-node scripts/complete-pending-payment.ts 4888fe36-2cca-4ad4-83aa-f70ea93e56e8
```

## API Endpoints для проверки статуса

### Проверить статус конкретного платежа

```bash
# Требуется авторизация (JWT token)
curl -X POST https://ak-kagaz-backend.vercel.app/api/payments/check/<paymentId> \
  -H "Authorization: Bearer <token>"
```

Этот эндпоинт:
- Запрашивает актуальный статус из Finik API
- Если платеж успешен, автоматически обновляет БД
- Отправляет уведомление в Telegram

### Проверить все незавершенные платежи (только админ)

```bash
# Требуется авторизация и права админа
curl -X POST https://ak-kagaz-backend.vercel.app/api/payments/check-pending \
  -H "Authorization: Bearer <admin-token>"
```

## Кнопка "Проверить статус вручную" на фронтенде

На странице результата оплаты (`/payment/success?paymentId=...`) пользователь видит:

1. **Автоматический polling** - каждые 5 секунд проверяется статус
2. **Кнопка "Проверить статус вручную"** - вызывает `/payments/check/:paymentId` напрямую из Finik API

Это позволяет:
- ✅ Не ждать следующего автоматического обновления
- ✅ Мгновенно получить актуальный статус из Finik
- ✅ Работать даже если вебхук не пришел

## Как это работает

### Схема работы с вебхуками

```
1. Пользователь оплачивает → Finik получает оплату
                                    ↓
2. Finik отправляет webhook → Backend обрабатывает → БД обновляется
                                    ↓
3. Frontend polling видит изменение → Показывает успех
```

### Схема работы с fallback (когда вебхук не приходит)

```
1. Пользователь оплачивает → Finik получает оплату
                                    ↓
2. Finik НЕ отправляет webhook (проблема на их стороне)
                                    ↓
3. Пользователь жмет "Проверить статус вручную"
                                    ↓
4. Backend запрашивает статус у Finik API
                                    ↓
5. Finik API подтверждает оплату
                                    ↓
6. Backend обновляет БД → Отправляет Telegram → Показывает успех
```

## Отладка

### Проверить доступность webhook endpoint

```bash
curl https://ak-kagaz-backend.vercel.app/api/payments/webhook/finik/test
```

Должен вернуть:
```json
{
  "status": "ok",
  "message": "Webhook endpoint is accessible",
  "timestamp": "2024-12-02T..."
}
```

### Проверить логи webhook

В Vercel Logs для бэкенда ищите:
```
🔔 Finik webhook received
🔗 Finik payment URLs:
   RedirectUrl: ...
   WebhookUrl: ...
```

### Проверить количество webhook событий

```sql
SELECT COUNT(*) FROM "PaymentWebhookEvent" 
WHERE provider = 'FINIK' 
AND "createdAt" > NOW() - INTERVAL '1 day';
```

## Troubleshooting

### Вебхуки не приходят

1. Проверьте CORS в `main.ts` - должен разрешать `*.finik.kg` и `*.averspay.kg`
2. Проверьте что webhook URL правильный в логах бэкенда
3. Используйте кнопку "Проверить статус вручную" как временное решение
4. Контактируйте поддержку Finik если проблема сохраняется

### Payment ID не совпадает в URL

Это известная проблема - Finik добавляет свой `?paymentId=` к RedirectUrl.
Решение: используйте paymentId из searchParams на фронтенде, игнорируйте несовпадение.

### 429 Too Many Requests

Polling слишком частый. Текущий интервал: 5 секунд. Не уменьшайте!

### Платеж завис в PENDING

Используйте скрипт для ручного завершения:
```bash
npm run complete-payments <paymentId>
```

Или используйте кнопку "Проверить статус вручную" на странице оплаты.


---

## Тестирование повторных покупок

### test-repeat-purchases.ts

Проверяет функциональность секции "Кайра сатып алуу" (Повторные покупки) для конкретного пользователя.

**Использование:**
```bash
npx ts-node scripts/test-repeat-purchases.ts <userId>
```

**Что проверяет:**
- ✅ Существует ли пользователь
- ✅ Количество оплаченных заказов (нужно 3+ для показа секции)
- ✅ Список товаров из доставленных заказов
- ✅ Товары отсортированы по частоте покупок

**Пример:**
```bash
npx ts-node scripts/test-repeat-purchases.ts cm3abc123xyz
```

**Пример вывода:**
```
🔍 Testing repeat purchases for user: cm3abc123xyz

✅ User: Иван Иванов

📦 Paid orders count: 5
✅ User has 3+ paid orders - section will show

📋 Delivered orders: 4

🛍️  Products for repeat purchase:

1. Бумага А4 (bought 3 times)
2. Ручки синие (bought 2 times)
3. Карандаши (bought 2 times)
4. Ластик (bought 1 time)
5. Линейка (bought 1 time)

✅ Test completed
```

**Условия показа секции:**
- Пользователь авторизован
- Количество оплаченных заказов ≥ 3
- В заказах есть активные товары
