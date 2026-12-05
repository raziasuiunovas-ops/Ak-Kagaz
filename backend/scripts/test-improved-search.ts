import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function testImprovedSearch() {
  console.log('=== TESTING IMPROVED SEARCH ===\n');

  const testQueries = [
    'тетради',
    'тетрадь',
    'ручки',
    'ручка',
    'блокноты',
    'школьные тетради',
    'тетради в клетку',
    'клетку',
  ];

  for (const search of testQueries) {
    console.log(`\n--- Searching for: "${search}" ---`);
    
    // Normalize search
    const normalizedSearch = search.trim().replace(/\s+/g, ' ');
    const words = normalizedSearch.split(' ');
    
    // Create stemmed versions
    const stemWords = words.map(word => 
      word
        .replace(/[иы]$/, '')
        .replace(/ей$/, '')
        .replace(/ами$/, '')
        .replace(/ах$/, '')
        .replace(/ом$/, '')
        .replace(/ую$/, '')
        .replace(/ая$/, '')
        .replace(/ой$/, '')
        .replace(/ые$/, '')
    );

    console.log(`Words: [${words.join(', ')}], Stemmed: [${stemWords.join(', ')}]`);

    const searchConditions = [];
    searchConditions.push(
      { sku: { contains: normalizedSearch, mode: 'insensitive' } },
      { slug: { contains: normalizedSearch, mode: 'insensitive' } },
    );

    words.forEach((word, index) => {
      const stemmed = stemWords[index];
      searchConditions.push(
        { translations: { some: { name: { contains: word, mode: 'insensitive' } } } },
        { translations: { some: { name: { contains: stemmed, mode: 'insensitive' } } } },
        { translations: { some: { description: { contains: word, mode: 'insensitive' } } } },
        { translations: { some: { shortDescription: { contains: word, mode: 'insensitive' } } } },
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
      take: 5,
    });

    console.log(`Found: ${results.length} products`);
    results.forEach((p, i) => {
      const ruName = p.translations[0]?.name || 'NO NAME';
      console.log(`  ${i + 1}. ${ruName}`);
    });
  }

  await prisma.$disconnect();
}

testImprovedSearch().catch((e) => {
  console.error('Error:', e);
  process.exit(1);
});
