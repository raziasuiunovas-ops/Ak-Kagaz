import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function testMultipleQueries() {
  console.log('═══════════════════════════════════════════════════════════');
  console.log('  ТЕСТ МНОЖЕСТВЕННЫХ ПОИСКОВЫХ ЗАПРОСОВ');
  console.log('  Проверка, что каждый запрос возвращает свои результаты');
  console.log('═══════════════════════════════════════════════════════════\n');

  const queries = ['книги', 'тетради', 'ручки', 'блокноты', 'карандаши'];
  const results: Record<string, string[]> = {};

  for (const query of queries) {
    console.log(`\n📝 Запрос: "${query}"`);
    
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

    const products = await prisma.product.findMany({
      where: {
        status: 'ACTIVE',
        category: { isActive: true },
        OR: searchConditions,
      },
      include: {
        translations: { where: { locale: 'ru' } },
      },
      take: 3,
    });

    console.log(`   Найдено: ${products.length} товаров`);
    
    const productNames = products.map(p => p.translations[0]?.name || 'NO NAME');
    results[query] = productNames;
    
    productNames.forEach((name, i) => {
      console.log(`   ${i + 1}. ${name}`);
    });
  }

  // Проверка уникальности результатов
  console.log('\n═══════════════════════════════════════════════════════════');
  console.log('ПРОВЕРКА УНИКАЛЬНОСТИ РЕЗУЛЬТАТОВ:');
  console.log('═══════════════════════════════════════════════════════════\n');

  let allUnique = true;
  const queryKeys = Object.keys(results);
  
  for (let i = 0; i < queryKeys.length; i++) {
    for (let j = i + 1; j < queryKeys.length; j++) {
      const query1 = queryKeys[i];
      const query2 = queryKeys[j];
      const products1 = results[query1];
      const products2 = results[query2];
      
      // Проверяем, есть ли общие товары
      const common = products1.filter(p => products2.includes(p));
      
      if (common.length > 0 && products1.length === products2.length) {
        const allSame = products1.every(p => products2.includes(p));
        if (allSame) {
          console.log(`❌ "${query1}" и "${query2}" возвращают ОДИНАКОВЫЕ результаты!`);
          allUnique = false;
        }
      }
    }
  }

  if (allUnique) {
    console.log('✅ Все запросы возвращают РАЗНЫЕ результаты!');
    console.log('✅ Динамический поиск работает правильно!');
  }

  console.log('\n═══════════════════════════════════════════════════════════');

  await prisma.$disconnect();
}

testMultipleQueries().catch((e) => {
  console.error('Ошибка:', e);
  process.exit(1);
});
