-- ============================================================
-- Seed Test Campaigns for AK KAGAZ
-- ============================================================
-- Run this after products are created
-- You can execute this via Prisma Studio or directly in PostgreSQL

-- Note: Replace product IDs with actual IDs from your database
-- To get product IDs, run: SELECT id, slug FROM "Product" WHERE status = 'ACTIVE' LIMIT 10;

-- ============================================================
-- Campaign 1: Black Friday 2026 (ACTIVE)
-- ============================================================

INSERT INTO "Campaign" (id, slug, type, "startDate", "endDate", status, "createdAt", "updatedAt")
VALUES (
  gen_random_uuid(),
  'black-friday-2026',
  'SEASONAL',
  '2026-11-25 00:00:00+00',
  '2026-11-30 23:59:59+00',
  'ACTIVE',
  NOW(),
  NOW()
)
ON CONFLICT (slug) DO NOTHING;

-- Translations for Black Friday
INSERT INTO "CampaignTranslation" (id, "campaignId", locale, name, description, "createdAt", "updatedAt")
SELECT 
  gen_random_uuid(),
  c.id,
  'ru',
  'Черная Пятница 2026',
  'Огромные скидки до 50% на все товары! Не упустите лучшие предложения года на канцтовары.',
  NOW(),
  NOW()
FROM "Campaign" c
WHERE c.slug = 'black-friday-2026'
ON CONFLICT DO NOTHING;

INSERT INTO "CampaignTranslation" (id, "campaignId", locale, name, description, "createdAt", "updatedAt")
SELECT 
  gen_random_uuid(),
  c.id,
  'ky',
  'Кара Жума 2026',
  'Бардык товарларга 50%га чейинки чоң арзандатуулар! Жылдын эң мыкты сунуштарын колдон чыгарбаңыз.',
  NOW(),
  NOW()
FROM "Campaign" c
WHERE c.slug = 'black-friday-2026'
ON CONFLICT DO NOTHING;

-- ============================================================
-- Campaign 2: Winter Sale 2026 (ACTIVE)
-- ============================================================

INSERT INTO "Campaign" (id, slug, type, "startDate", "endDate", status, "createdAt", "updatedAt")
VALUES (
  gen_random_uuid(),
  'winter-sale-2026',
  'CLEARANCE',
  '2026-11-20 00:00:00+00',
  '2027-01-31 23:59:59+00',
  'ACTIVE',
  NOW(),
  NOW()
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO "CampaignTranslation" (id, "campaignId", locale, name, description, "createdAt", "updatedAt")
SELECT 
  gen_random_uuid(),
  c.id,
  'ru',
  'Зимняя Распродажа',
  'Скидки на канцтовары для офиса и творчества. Успейте купить по выгодным ценам!',
  NOW(),
  NOW()
FROM "Campaign" c
WHERE c.slug = 'winter-sale-2026'
ON CONFLICT DO NOTHING;

INSERT INTO "CampaignTranslation" (id, "campaignId", locale, name, description, "createdAt", "updatedAt")
SELECT 
  gen_random_uuid(),
  c.id,
  'ky',
  'Кышкы Сатуу',
  'Кеңсе жана чыгармачылык үчүн буюмдарга арзандатуулар. Акылга ылайыктуу баада сатып алууга үлгүрүңүз!',
  NOW(),
  NOW()
FROM "Campaign" c
WHERE c.slug = 'winter-sale-2026'
ON CONFLICT DO NOTHING;

-- ============================================================
-- Campaign 3: Flash Sale November (ACTIVE)
-- ============================================================

INSERT INTO "Campaign" (id, slug, type, "startDate", "endDate", status, "createdAt", "updatedAt")
VALUES (
  gen_random_uuid(),
  'flash-sale-november',
  'FLASH',
  '2026-11-20 00:00:00+00',
  '2026-12-05 23:59:59+00',
  'ACTIVE',
  NOW(),
  NOW()
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO "CampaignTranslation" (id, "campaignId", locale, name, description, "createdAt", "updatedAt")
SELECT 
  gen_random_uuid(),
  c.id,
  'ru',
  '⚡ Молниеносная Распродажа',
  'Только 2 недели! Супер цены на избранные товары. Количество ограничено!',
  NOW(),
  NOW()
FROM "Campaign" c
WHERE c.slug = 'flash-sale-november'
ON CONFLICT DO NOTHING;

INSERT INTO "CampaignTranslation" (id, "campaignId", locale, name, description, "createdAt", "updatedAt")
SELECT 
  gen_random_uuid(),
  c.id,
  'ky',
  '⚡ Чагылган Сатуу',
  'Болгону 2 жума! Тандалган товарларга супер баалар. Саны чектелүү!',
  NOW(),
  NOW()
FROM "Campaign" c
WHERE c.slug = 'flash-sale-november'
ON CONFLICT DO NOTHING;

-- ============================================================
-- Campaign 4: Back to School 2027 (SCHEDULED)
-- ============================================================

INSERT INTO "Campaign" (id, slug, type, "startDate", "endDate", status, "createdAt", "updatedAt")
VALUES (
  gen_random_uuid(),
  'back-to-school-2027',
  'SEASONAL',
  '2027-08-01 00:00:00+00',
  '2027-09-15 23:59:59+00',
  'SCHEDULED',
  NOW(),
  NOW()
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO "CampaignTranslation" (id, "campaignId", locale, name, description, "createdAt", "updatedAt")
SELECT 
  gen_random_uuid(),
  c.id,
  'ru',
  'Снова в школу!',
  'Специальные цены на школьные принадлежности. Подготовьтесь к новому учебному году выгодно!',
  NOW(),
  NOW()
FROM "Campaign" c
WHERE c.slug = 'back-to-school-2027'
ON CONFLICT DO NOTHING;

INSERT INTO "CampaignTranslation" (id, "campaignId", locale, name, description, "createdAt", "updatedAt")
SELECT 
  gen_random_uuid(),
  c.id,
  'ky',
  'Мектепке кайра!',
  'Мектеп буюмдарына атайын баалар. Жаңы окуу жылына пайдалуу даярданыңыз!',
  NOW(),
  NOW()
FROM "Campaign" c
WHERE c.slug = 'back-to-school-2027'
ON CONFLICT DO NOTHING;

-- ============================================================
-- Add Products to Campaigns
-- ============================================================
-- Note: You need to replace 'PRODUCT_ID_HERE' with actual product IDs
-- Get IDs with: SELECT id, slug FROM "Product" WHERE status = 'ACTIVE' LIMIT 10;

-- Example for Black Friday (add 5 products with 25-45% discounts)
/*
INSERT INTO "CampaignProduct" (id, "campaignId", "productId", "discountPercentage", "specialPrice", "createdAt", "updatedAt")
SELECT 
  gen_random_uuid(),
  c.id,
  'PRODUCT_ID_HERE',
  25,
  NULL,
  NOW(),
  NOW()
FROM "Campaign" c
WHERE c.slug = 'black-friday-2026';
*/

-- Verification queries:
-- SELECT * FROM "Campaign";
-- SELECT * FROM "CampaignTranslation";
-- SELECT * FROM "CampaignProduct";
