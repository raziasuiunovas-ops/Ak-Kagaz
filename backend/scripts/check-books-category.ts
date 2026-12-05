import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function checkBooksCategory() {
  console.log('Товары в категории "Книги и обучение":\n');

  const category = await prisma.category.findFirst({
    where: {
      translations: {
        some: {
          locale: 'ru',
          name: { contains: 'книг', mode: 'insensitive' },
        },
      },
    },
    include: {
      translations: { where: { locale: 'ru' } },
      products: {
        where: { status: 'ACTIVE' },
        include: {
          translations: { where: { locale: 'ru' } },
        },
        take: 10,
      },
    },
  });

  if (category) {
    console.log(`Категория: ${category.translations[0]?.name}`);
    console.log(`Slug: ${category.slug}`);
    console.log(`Товаров: ${category.products.length}\n`);

    category.products.forEach((p, i) => {
      console.log(`${i + 1}. ${p.translations[0]?.name || 'NO NAME'}`);
    });
  } else {
    console.log('Категория не найдена');
  }

  await prisma.$disconnect();
}

checkBooksCategory().catch(console.error);
