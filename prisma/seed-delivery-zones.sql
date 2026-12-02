-- Создание зон доставки для AK KAGAZ
-- Эти данные определяют стоимость доставки по городам и регионам

-- Удаляем старые зоны доставки, если есть
DELETE FROM "delivery_zones";

-- Добавляем зоны доставки
INSERT INTO "delivery_zones" (
  "id", 
  "name", 
  "city", 
  "region", 
  "baseFee", 
  "freeDeliveryThreshold", 
  "isActive", 
  "createdAt", 
  "updatedAt"
) VALUES

-- ОШ (главный город)
(
  'zone-osh-center',
  'Ош - Центр',
  'Ош',
  NULL,
  100.00,
  2000.00,
  true,
  NOW(),
  NOW()
),
(
  'zone-osh-all',
  'Ош - Весь город',
  'ош',
  NULL,
  100.00,
  2000.00,
  true,
  NOW(),
  NOW()
),

-- БИШКЕК
(
  'zone-bishkek',
  'Бишкек',
  'Бишкек',
  NULL,
  200.00,
  3000.00,
  true,
  NOW(),
  NOW()
),
(
  'zone-bishkek-lower',
  'Бишкек (кириллица)',
  'бишкек',
  NULL,
  200.00,
  3000.00,
  true,
  NOW(),
  NOW()
),

-- ДЖАЛАЛ-АБАД
(
  'zone-jalal-abad',
  'Джалал-Абад',
  'Джалал-Абад',
  NULL,
  150.00,
  2500.00,
  true,
  NOW(),
  NOW()
),
(
  'zone-jalal-abad-lower',
  'Джалал-Абад (кириллица)',
  'джалал-абад',
  NULL,
  150.00,
  2500.00,
  true,
  NOW(),
  NOW()
),

-- УЗГЕН
(
  'zone-uzgen',
  'Узген',
  'Узген',
  NULL,
  120.00,
  2000.00,
  true,
  NOW(),
  NOW()
),
(
  'zone-uzgen-lower',
  'Узген (кириллица)',
  'узген',
  NULL,
  120.00,
  2000.00,
  true,
  NOW(),
  NOW()
),

-- КАРАСУУ
(
  'zone-kara-suu',
  'Карасуу',
  'Карасуу',
  NULL,
  120.00,
  2000.00,
  true,
  NOW(),
  NOW()
),
(
  'zone-kara-suu-lower',
  'Карасуу (кириллица)',
  'карасуу',
  NULL,
  120.00,
  2000.00,
  true,
  NOW(),
  NOW()
),

-- Другие города по запросу
-- Если доставка не настроена, пользователь увидит ошибку и сможет связаться с магазином

-- УНИВЕРСАЛЬНАЯ ЗОНА (на случай, если город не найден)
-- Включаем только если хотите принимать заказы из любых городов
(
  'zone-default-kg',
  'Кыргызстан - Другие города',
  'other',
  NULL,
  300.00,
  5000.00,
  false, -- Отключено по умолчанию, активируйте при необходимости
  NOW(),
  NOW()
);

-- Проверка: показать все зоны доставки
SELECT "name", "city", "region", "baseFee", "freeDeliveryThreshold", "isActive" 
FROM "delivery_zones" 
ORDER BY "baseFee" ASC;
