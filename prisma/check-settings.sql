-- Проверка всех настроек сайта
SELECT "key", "value", "description", "isPublic" 
FROM "store_settings" 
WHERE "key" LIKE 'site.%' OR "key" LIKE 'social.%' 
ORDER BY "key";
