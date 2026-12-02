-- Add AK KAGAZ pickup location
INSERT INTO "pickup_locations" (
  "id",
  "name",
  "address",
  "city",
  "region",
  "phone",
  "workingHours",
  "isActive",
  "createdAt",
  "updatedAt"
) VALUES (
  'ak-kagaz-osh-main',
  'AK KAGAZ - Ош',
  'ул. Аскара Шакирова, 258',
  'Ош',
  'Ошская область',
  '+996 XXX XXX XXX',
  'Ежедневно 08:00-20:00',
  true,
  NOW(),
  NOW()
);
