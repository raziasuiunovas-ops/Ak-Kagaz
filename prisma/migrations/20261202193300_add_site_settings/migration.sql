-- Add initial site settings for contacts and social media
INSERT INTO "store_settings" ("id", "key", "value", "type", "description", "isPublic", "createdAt", "updatedAt") VALUES
-- Contact Information
('site-phone-1', 'site.phone.1', '+996 706 343 365', 'GENERAL', 'Основной номер телефона (WhatsApp)', true, NOW(), NOW()),
('site-phone-2', 'site.phone.2', '+996 505 55 58 28', 'GENERAL', 'Дополнительный номер телефона', true, NOW(), NOW()),
('site-phone-3', 'site.phone.3', '+996 500 10 96 97', 'GENERAL', 'Дополнительный номер телефона', true, NOW(), NOW()),
('site-email', 'site.email', 'info@ak-kagaz.kg', 'GENERAL', 'Email для связи', true, NOW(), NOW()),
('site-address', 'site.address', 'ул. Аскара Шакирова, 258, Ош, Кыргызстан', 'GENERAL', 'Физический адрес магазина', true, NOW(), NOW()),
('site-working-hours', 'site.working_hours', 'Ежедневно 08:00-20:00', 'GENERAL', 'Режим работы', true, NOW(), NOW()),

-- Social Media Links
('social-instagram', 'social.instagram', 'https://www.instagram.com/ak_kagaz_osh', 'GENERAL', 'Instagram профиль', true, NOW(), NOW()),
('social-whatsapp', 'social.whatsapp', 'https://wa.me/996706343365', 'GENERAL', 'WhatsApp ссылка', true, NOW(), NOW()),
('social-2gis', 'social.2gis', 'https://2gis.kg/osh/firm/70000001078534567', 'GENERAL', '2ГИС ссылка', true, NOW(), NOW()),

-- Site Description
('site-description-ru', 'site.description.ru', 'Ош шаарындагы кеңсе буюмдарынын онлайн дүкөнү', 'GENERAL', 'Описание сайта на русском', true, NOW(), NOW()),
('site-description-ky', 'site.description.ky', 'Ош шаарындагы кеңсе буюмдарынын онлайн дүкөнү', 'GENERAL', 'Описание сайта на киргизском', true, NOW(), NOW())

ON CONFLICT (key) DO UPDATE SET
  value = EXCLUDED.value,
  "updatedAt" = NOW();
