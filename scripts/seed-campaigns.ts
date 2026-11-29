/**
 * Seed script to create test campaigns for AK KAGAZ
 * Run: npx tsx scripts/seed-campaigns.ts
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding campaigns...\n');

  // Get some active products to add to campaigns
  const products = await prisma.product.findMany({
    where: { status: 'ACTIVE' },
    take: 10,
    select: { id: true },
  });

  if (products.length === 0) {
    console.error('❌ No active products found. Please add products first.');
    process.exit(1);
  }

  console.log(`✅ Found ${products.length} active products\n`);

  // Campaign 1: Black Friday
  const blackFriday = await prisma.campaign.upsert({
    where: { slug: 'black-friday-2026' },
    update: {},
    create: {
      slug: 'black-friday-2026',
      type: 'SEASONAL',
      startDate: new Date('2026-11-25T00:00:00Z'),
      endDate: new Date('2026-11-30T23:59:59Z'),
      status: 'ACTIVE',
      translations: {
        create: [
          {
            locale: 'ru',
            name: 'Черная Пятница 2026',
            description: 'Огромные скидки до 50% на все товары! Не упустите лучшие предложения года на канцтовары.',
          },
          {
            locale: 'ky',
            name: 'Кара Жума 2026',
            description: 'Бардык товарларга 50%га чейинки чоң арзандатуулар! Жылдын эң мыкты сунуштарын колдон чыгарбаңыз.',
          },
        ],
      },
      products: {
        create: products.slice(0, 5).map((product, index) => ({
          productId: product.id,
          discountPercentage: 25 + (index * 5), // 25%, 30%, 35%, 40%, 45%
          specialPrice: null,
        })),
      },
    },
  });

  console.log(`✅ Created: ${blackFriday.slug}`);

  // Campaign 2: Back to School
  const backToSchool = await prisma.campaign.upsert({
    where: { slug: 'back-to-school-2027' },
    update: {},
    create: {
      slug: 'back-to-school-2027',
      type: 'SEASONAL',
      startDate: new Date('2027-08-01T00:00:00Z'),
      endDate: new Date('2027-09-15T23:59:59Z'),
      status: 'SCHEDULED',
      translations: {
        create: [
          {
            locale: 'ru',
            name: 'Снова в школу!',
            description: 'Специальные цены на школьные принадлежности. Подготовьтесь к новому учебному году выгодно!',
          },
          {
            locale: 'ky',
            name: 'Мектепке кайра!',
            description: 'Мектеп буюмдарына атайын баалар. Жаңы окуу жылына пайдалуу даярданыңыз!',
          },
        ],
      },
      products: {
        create: products.slice(5, 8).map(() => ({
          productId: products[Math.floor(Math.random() * products.length)].id,
          discountPercentage: 15,
          specialPrice: null,
        })),
      },
    },
  });

  console.log(`✅ Created: ${backToSchool.slug}`);

  // Campaign 3: Winter Sale (Active)
  const winterSale = await prisma.campaign.upsert({
    where: { slug: 'winter-sale-2026' },
    update: {},
    create: {
      slug: 'winter-sale-2026',
      type: 'CLEARANCE',
      startDate: new Date('2026-11-20T00:00:00Z'),
      endDate: new Date('2027-01-31T23:59:59Z'),
      status: 'ACTIVE',
      translations: {
        create: [
          {
            locale: 'ru',
            name: 'Зимняя Распродажа',
            description: 'Скидки на канцтовары для офиса и творчества. Успейте купить по выгодным ценам!',
          },
          {
            locale: 'ky',
            name: 'Кышкы Сатуу',
            description: 'Кеңсе жана чыгармачылык үчүн буюмдарга арзандатуулар. Акылга ылайыктуу баада сатып алууга үлгүрүңүз!',
          },
        ],
      },
      products: {
        create: products.slice(0, 6).map((product, index) => ({
          productId: product.id,
          discountPercentage: 20,
          specialPrice: null,
        })),
      },
    },
  });

  console.log(`✅ Created: ${winterSale.slug}`);

  // Campaign 4: Flash Sale (Active - short term)
  const flashSale = await prisma.campaign.upsert({
    where: { slug: 'flash-sale-november' },
    update: {},
    create: {
      slug: 'flash-sale-november',
      type: 'FLASH',
      startDate: new Date('2026-11-20T00:00:00Z'),
      endDate: new Date('2026-12-05T23:59:59Z'),
      status: 'ACTIVE',
      translations: {
        create: [
          {
            locale: 'ru',
            name: '⚡ Молниеносная Распродажа',
            description: 'Только 2 недели! Супер цены на избранные товары. Количество ограничено!',
          },
          {
            locale: 'ky',
            name: '⚡ Чагылган Сатуу',
            description: 'Болгону 2 жума! Тандалган товарларга супер баалар. Саны чектелүү!',
          },
        ],
      },
      products: {
        create: products.slice(2, 5).map((product) => ({
          productId: product.id,
          discountPercentage: 35,
          specialPrice: null,
        })),
      },
    },
  });

  console.log(`✅ Created: ${flashSale.slug}`);

  console.log('\n🎉 Campaign seeding completed!');
  console.log('\n📊 Summary:');
  console.log('  - Black Friday 2026 (ACTIVE)');
  console.log('  - Winter Sale 2026 (ACTIVE)');
  console.log('  - Flash Sale November (ACTIVE)');
  console.log('  - Back to School 2027 (SCHEDULED)');
  console.log('\n✨ Check /campaigns page to see active campaigns!');
}

main()
  .catch((e) => {
    console.error('❌ Error seeding campaigns:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
