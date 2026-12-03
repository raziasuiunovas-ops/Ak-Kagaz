/**
 * Seed store info to production database
 * Run this once to add initial store information
 * 
 * Usage: node seed-store-info-production.js
 */

const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding store info to production...');

  try {
    const storeInfo = await prisma.storeInfo.upsert({
      where: { key: 'main' },
      update: {},
      create: {
        key: 'main',
        titleRu: 'АК КАГАЗ дүкөнү женунде',
        titleKy: 'АК КАГАЗ дүкөнү женунде',
        descriptionRu:
          'АК КАГАЗ — это современный интернет-магазин канцелярских товаров в городе Ош. Мы предлагаем широкий ассортимент качественной продукции для офиса, учёбы и творчества.',
        descriptionKy:
          'АК КАГАЗ — Ош шаарындагы кеңсе товарларынын заманбап интернет-дүкөнү. Биз кеңсе, окуу жана чыгармачылык үчүн сапаттуу продукциянын кең ассортиментин сунуштайбыз.',
        address: 'Ош, Кыргызстан',
        phone: '+996 XXX XXX XXX',
        email: 'info@ak-kagaz.kg',
        workingHours: 'Пн-Сб: 9:00-18:00',
        imageUrl: '/uploads/store-info/store-main.png',
        isActive: true,
      },
    });

    console.log('✅ Store info created/updated:', {
      id: storeInfo.id,
      key: storeInfo.key,
      titleRu: storeInfo.titleRu,
    });
    console.log('\n✨ Done! Store info is ready.');
  } catch (error) {
    console.error('❌ Error seeding store info:', error);
    throw error;
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
