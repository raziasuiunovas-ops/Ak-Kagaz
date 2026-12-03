import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding store info...');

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

  console.log('Store info created:', storeInfo);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
