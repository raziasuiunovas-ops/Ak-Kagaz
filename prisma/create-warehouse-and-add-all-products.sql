-- Создаем склад и добавляем ВСЕ товары

-- Создаем главный склад
INSERT INTO warehouses (id, name, code, address, city, phone, "isActive", "isDefault", "createdAt", "updatedAt")
VALUES ('clzwarehouse001', 'Главный склад - Ош', 'OSH-MAIN', 'ул. Аскара Шакирова 258', 'Ош', '+996 505 55 58 28', true, true, NOW(), NOW())
ON CONFLICT (id) DO UPDATE SET "isActive" = true;

-- Удаляем все старые записи о товарах на складе
DELETE FROM stocks WHERE "warehouseId" = 'clzwarehouse001';

-- Добавляем ВСЕ товары на склад (100 единиц каждого)
INSERT INTO stocks ("id", "warehouseId", "productId", quantity, reserved, available, "minQuantity", "maxQuantity", "createdAt", "updatedAt")
SELECT 
  gen_random_uuid()::text,
  'clzwarehouse001',
  p.id,
  100, -- количество
  0,   -- зарезервировано
  100, -- доступно
  10,  -- минимум
  1000, -- максимум
  NOW(),
  NOW()
FROM products p
WHERE p.status = 'ACTIVE';

-- Проверка: показать сколько товаров добавлено
SELECT 
  COUNT(*) as total_products,
  SUM(quantity) as total_quantity
FROM stocks
WHERE "warehouseId" = 'clzwarehouse001';

-- Показать первые 10 товаров
SELECT 
  pt.name,
  s.quantity,
  s.available
FROM stocks s
LEFT JOIN product_translations pt ON pt."productId" = s."productId" AND pt.locale = 'ru'
WHERE s."warehouseId" = 'clzwarehouse001'
LIMIT 10;
