import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function finalSearchTest() {
  console.log('═══════════════════════════════════════════════════════════');
  console.log('  ФИНАЛЬНЫЙ ТЕСТ ПОИСКОВОЙ СИСТЕМЫ AK KAGAZ');
  console.log('═══════════════════════════════════════════════════════════\n');

  const testCases = [
    { query: 'тетради', expected: '≥4', description: 'Множественное число' },
    { query: 'тетрадь', expected: '≥4', description: 'Единственное число' },
    { query: 'ручки', expected: '≥1', description: 'Множественное число ручки' },
    { query: 'ручка', expected: '≥1', description: 'Единственное число ручка' },
    { query: 'блокноты', expected: '≥2', description: 'Блокноты' },
    { query: 'школьные тетради', expected: '≥1', description: 'Два слова' },
    { query: 'клетку', expected: '≥1', description: 'Поиск по описанию' },
    { query: 'ТЕТРАДИ', expected: '≥4', description: 'Заглавные буквы' },
    { query: '  тетради  ', expected: '≥4', description: 'С пробелами' },
    { query: 'карандаши', expected: '≥1', description: 'Карандаши' },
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

finalSearchTest().catch((e) => {
  console.error('Ошибка:', e);
  process.exit(1);
});
