-- Проверяем последние заказы
SELECT 
  o.id,
  o."orderNumber",
  o.status,
  o.total,
  o."createdAt"
FROM "Order" o
ORDER BY o."createdAt" DESC
LIMIT 5;

-- Проверяем последние платежи
SELECT 
  p.id,
  p."orderId",
  p.status,
  p.amount,
  p.provider,
  p."providerPaymentId",
  p."createdAt",
  p."completedAt"
FROM "Payment" p
ORDER BY p."createdAt" DESC
LIMIT 5;

-- Проверяем webhook события
SELECT 
  w.id,
  w."paymentId",
  w."eventType",
  w.status,
  w."processedAt",
  LEFT(w.payload::text, 200) as payload_preview
FROM "PaymentWebhookEvent" w
ORDER BY w."createdAt" DESC
LIMIT 5;

-- Проверяем есть ли вообще webhook события
SELECT COUNT(*) as webhook_count FROM "PaymentWebhookEvent";
