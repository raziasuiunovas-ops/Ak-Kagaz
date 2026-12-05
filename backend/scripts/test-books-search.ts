import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function testBooksSearch() {
  console.log('═══════════════════════════════════════════════════════════');
  console.log('  ДИАГНОСТИКА ПОИСКА "КНИГИ"');
  console.log('═══════════════════════════════════════════════════════════\n');

  // 1. Проверяем, есть ли книги в базе
  console.log('1. Поиск товаров со словом "книг" в названии...');
  const booksInDb = await prisma.productTranslation.findMany({
    where: {
      locale: 'ru',
      name: { contains: 'книг', mode: 'insensitive' },
    },
    include: {
      product: {
        include: {
          category: true,
        },
      },
    },
  });

  console.log(`   Найдено: ${booksInDb.length} товаров`);
  booksInDb.forEach((pt, i) => {
    console.log(`   ${i + 1}. ${pt.name} (Status: ${pt.product.status}, Category: ${pt.product.category.slug})`);
  });

  // 2. Проверяем категории с книгами
  console.log('\n2. Поиск категорий со словом "книг"...');
  const bookCategories = await prisma.categoryTranslation.findMany({
    where: {
      locale: 'ru',
      name: { contains: 'книг', mode: 'insensitive' },
    },
    include: {
      category: {
        include: {
          _count: {
            select: { products: true },
          },
        },
      },
    },
  });

  console.log(`   Найдено: ${bookCategories.length} категорий`);
  bookCategories.forEach((ct, i) => {
    console.log(`   ${i + 1}. ${ct.name} (${ct.category._count.products} товаров, Active: ${ct.category.isActive})`);
  });

  // 3. Тестируем текущий алгоритм поиска
  console.log('\n3. Тест алгоритма поиска для "книги"...');
  const search = 'книги';
  const normalizedSearch = search.trim().replace(/\s+/g, ' ');
  const words = normalizedSearch.split(' ');
  
  const stemWords = words.map(word => {
    const lowerWord = word.toLowerCase();
    return lowerWord
      .replace(/[иы]$/, '')
      .replace(/ей$/, '')
      .replace(/ами$/, '')
      .replace(/ах$/, '')
      .replace(/ом$/, '')
      .replace(/ую$/, '')
      .replace(/ая$/, '')
      .replace(/ой$/, '')
      .replace(/ые$/, '');
  });

  console.log(`   Слова: [${words.join(', ')}]`);
  console.log(`   Stemmed: [${stemWords.join(', ')}]`);

  const searchConditions = [];
  searchConditions.push(
    { sku: { contains: normalizedSearch, mode: 'insensitive' as const } },
    { slug: { contains: normalizedSearch, mode: 'insensitive' as const } },
  );

  words.forEach((word, index) => {
    const stemmed = stemWords[index];
    searchConditions.push(
      { translations: { some: { name: { contains: word, mode: 'insensitive' as const } } } },
      { translations: { some: { name: { contains: stemmed, mode: 'insensitive' as const } } } },
      { translations: { some: { description: { contains: word, mode: 'insensitive' as const } } } },
      { translations: { some: { shortDescription: { contains: word, mode: 'insensitive' as const } } } },
      { category: { translations: { some: { name: { contains: word, mode: 'insensitive' as const } } } } },
      { category: { translations: { some: { name: { contains: stemmed, mode: 'insensitive' as const } } } } },
    );
  });

  const results = await prisma.product.findMany({
    where: {
      status: 'ACTIVE',
      category: { isActive: true },
      OR: searchConditions,
    },
    include: {
      translations: { where: { locale: 'ru' } },
      category: { include: { translations: { where: { locale: 'ru' } } } },
    },
  });

  console.log(`\n   Результат: ${results.length} товаров`);
  results.forEach((p, i) => {
    console.log(`   ${i + 1}. ${p.translations[0]?.name || 'NO NAME'} (Категория: ${p.category.translations[0]?.name})`);
  });

  // 4. Проверяем, есть ли товары с "книг" которые ACTIVE
  console.log('\n4. ACTIVE товары с "книг" в названии...');
  const activeBooks = await prisma.product.findMany({
    where: {
      status: 'ACTIVE',
      translations: {
        some: {
          locale: 'ru',
          name: { contains: 'книг', mode: 'insensitive' },
        },
      },
    },
    include: {
      translations: { where: { locale: 'ru' } },
      category: true,
    },
  });

  console.log(`   Найдено: ${activeBooks.length} ACTIVE товаров`);
  activeBooks.forEach((p, i) => {
    console.log(`   ${i + 1}. ${p.translations[0]?.name} (Category Active: ${p.category.isActive})`);
  });

  console.log('\n═══════════════════════════════════════════════════════════');
  
  await prisma.$disconnect();
}

testBooksSearch().catch((e) => {
  console.error('Ошибка:', e);
  process.exit(1);
});
