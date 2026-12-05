import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function finalTestAllSearches() {
  console.log('═══════════════════════════════════════════════════════════');
  console.log('  ФИНАЛЬНЫЙ ТЕСТ ВСЕХ ПОИСКОВЫХ ЗАПРОСОВ');
  console.log('═══════════════════════════════════════════════════════════\n');

  const testCases = [
    { query: 'книги', expected: '≥5', description: 'Поиск по категории "Книги"' },
    { query: 'тетради', expected: '≥4', description: 'Множественное число' },
    { query: 'ручки', expected: '≥1', description: 'Ручки' },
    { query: 'блокноты', expected: '≥2', description: 'Блокноты' },
    { query: 'школьные', expected: '≥1', description: 'Школьные товары' },
    { query: 'учебник', expected: '≥1', description: 'Учебники' },
    { query: 'КНИГИ', expected: '≥5', description: 'Заглавные буквы' },
  ];

  let passed = 0;
  let failed = 0;

  for (const { query, expected, description } of testCases) {
    const normalizedSearch = query.trim().replace(/\s+/g, ' ');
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
      },
    });

    const count = results.length;
    const expectedNum = parseInt(expected.replace('≥', ''));
    const success = count >= expectedNum;

    console.log(`${success ? '✅' : '❌'} "${query}" → ${count} товаров`);
    console.log(`   ${description} | Ожидалось: ${expected}`);
    
    if (results.length > 0 && results.length <= 3) {
      results.forEach(p => {
        console.log(`   - ${p.translations[0]?.name || 'NO NAME'}`);
      });
    } else if (results.length > 3) {
      console.log(`   - ${results[0].translations[0]?.name || 'NO NAME'}`);
      console.log(`   - ${results[1].translations[0]?.name || 'NO NAME'}`);
      console.log(`   ... и ещё ${results.length - 2}`);
    }
    console.log('');

    if (success) {
      passed++;
    } else {
      failed++;
    }
  }

  console.log('═══════════════════════════════════════════════════════════');
  console.log(`ИТОГО: ${passed} из ${testCases.length} тестов пройдено`);
  if (failed > 0) {
    console.log(`❌ Провалено: ${failed}`);
  } else {
    console.log('✅ ВСЕ ТЕСТЫ ПРОШЛИ УСПЕШНО!');
  }
  console.log('═══════════════════════════════════════════════════════════');

  await prisma.$disconnect();
}

finalTestAllSearches().catch((e) => {
  console.error('Ошибка:', e);
  process.exit(1);
});
