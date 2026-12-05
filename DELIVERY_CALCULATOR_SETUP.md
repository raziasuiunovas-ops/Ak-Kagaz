# 🚀 Инструкция по запуску калькулятора доставки

## ✅ Что было создано

### Frontend компоненты
- ✅ `frontend/src/components/DeliveryCalculator/DeliveryCalculator.tsx`
- ✅ `frontend/src/components/DeliveryCalculator/DeliveryCalculator.module.css`
- ✅ `frontend/src/components/DeliveryCalculator/index.ts`
- ✅ `frontend/src/components/DeliveryCalculator/README.md`

### Backend модули
- ✅ `backend/src/delivery-zones/delivery-zones.controller.ts`
- ✅ `backend/src/delivery-zones/delivery-zones.service.ts`
- ✅ `backend/src/delivery-zones/delivery-zones.module.ts`

### Обновленные файлы
- ✅ `frontend/src/pages/DeliveryPage/DeliveryPage.tsx` - добавлен калькулятор
- ✅ `frontend/src/pages/DeliveryPage/DeliveryPage.module.css` - обновлен layout
- ✅ `backend/src/app.module.ts` - подключен новый модуль
- ✅ `frontend/src/contexts/LocaleContext.tsx` - добавлены переводы

---

## 📋 Шаги для запуска

### 1. Проверка базы данных

Убедитесь, что в базе данных есть зоны доставки. Если нет, выполните:

```bash
# Подключитесь к базе данных и выполните
psql -d your_database_name -f prisma/seed-delivery-zones.sql

# Или через Prisma Studio проверьте таблицу DeliveryZone
npx prisma studio
```

### 2. Перезапуск Backend

```bash
cd backend

# Установите зависимости если нужно
npm install

# Запустите в dev режиме
npm run start:dev

# Backend должен запуститься на http://localhost:4000
```

**Проверка:** Откройте http://localhost:4000/delivery-zones
Должен вернуться JSON с активными зонами доставки.

### 3. Перезапуск Frontend

```bash
cd frontend

# Установите зависимости если нужно
npm install

# Запустите в dev режиме
npm run dev

# Frontend должен запуститься на http://localhost:5173
```

### 4. Тестирование

Откройте в браузере: http://localhost:5173/delivery

**Что должно работать:**
- ✅ Калькулятор отображается справа от основного контента
- ✅ Dropdown с городами загружается из API
- ✅ Можно выбрать город и ввести сумму
- ✅ При нажатии "Рассчитать" показывается результат
- ✅ Если сумма > порога - показывается "Бесплатная доставка!"
- ✅ Если сумма < порога - показывается стоимость и подсказка
- ✅ Анимации работают плавно
- ✅ Переключение языка (RU/KY) работает
- ✅ Темная тема работает корректно
- ✅ На мобильных устройствах адаптивный дизайн

---

## 🐛 Возможные проблемы и решения

### Проблема: Dropdown пустой
**Причина:** Нет данных в базе или API недоступен  
**Решение:** 
```bash
# Проверьте endpoint
curl http://localhost:4000/delivery-zones

# Если пусто, добавьте зоны через SQL
psql -d your_db -f prisma/seed-delivery-zones.sql
```

### Проблема: CORS ошибка
**Причина:** Backend не разрешает запросы с frontend  
**Решение:** Проверьте `backend/src/main.ts` - должен быть `app.enableCors()`

### Проблема: Переводы не работают
**Причина:** Не обновился файл локализации  
**Решение:** 
```bash
# Перезапустите frontend
cd frontend
npm run dev
```

### Проблема: Калькулятор не sticky
**Причина:** Экран меньше 1200px  
**Решение:** Это нормально, на планшетах/мобильных sticky отключен

---

## 🎨 Настройка дизайна

Если хотите изменить цвета или стили:

1. **Основные цвета** - `DeliveryCalculator.module.css`:
   ```css
   --primary: #26577C;
   --accent: #E55604;
   --success: #10B981;
   ```

2. **Анимации** - можно отключить для debugging:
   ```css
   @media (prefers-reduced-motion: reduce) {
     * { animation: none !important; }
   }
   ```

3. **Размеры** - изменить ширину калькулятора:
   ```css
   .contentGrid {
     grid-template-columns: 1fr 450px; /* Измените 450px */
   }
   ```

---

## 📊 API Endpoint

### GET /delivery-zones

**Response:**
```json
[
  {
    "id": "zone-osh-center",
    "name": "Ош - Центр",
    "city": "Ош",
    "baseFee": 100,
    "freeDeliveryThreshold": 2000,
    "isActive": true
  },
  {
    "id": "zone-bishkek",
    "name": "Бишкек",
    "city": "Бишкек",
    "baseFee": 200,
    "freeDeliveryThreshold": 3000,
    "isActive": true
  }
]
```

**Параметры:**
- `city` - название города (case insensitive)
- `baseFee` - базовая стоимость доставки
- `freeDeliveryThreshold` - порог для бесплатной доставки

---

## 🎯 Следующие улучшения (опционально)

### 1. История расчетов
Сохранять последние расчеты пользователя в localStorage

### 2. Интеграция с корзиной
Автоматически брать сумму из корзины, если она не пустая

### 3. Карта зон
Добавить интерактивную карту Кыргызстана с зонами

### 4. Уведомления
Telegram/Email уведомления при изменении цен доставки

### 5. Промокоды
Поле для ввода промокода на бесплатную доставку

---

## 📞 Поддержка

Если что-то не работает:
1. Проверьте консоль браузера (F12)
2. Проверьте логи backend
3. Убедитесь, что оба сервера запущены
4. Проверьте переменные окружения (.env файлы)

---

## ✨ Готово!

Калькулятор доставки готов к использованию! 🎉

**Что получилось:**
- ✅ Стильный и современный дизайн
- ✅ Плавные анимации и переходы
- ✅ Полная адаптивность
- ✅ Двуязычность (RU/KY)
- ✅ Темная тема
- ✅ Отличный UX

**Пользователям это понравится!** 💚
