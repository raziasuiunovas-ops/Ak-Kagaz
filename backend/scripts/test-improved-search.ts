import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function testImprovedSearch() {
  console.log('=== TESTING IMPROVED SEARCH ===\n');

  const testQueries = [
    'тетради',
    'тетрадь',
    'тетрадка',
    'ручки',
    'ручка',
    'карандаши',
    'карандаш',
    'блокноты',
    'блокнот',
    'школьные тетради',
    'тетради в клетку',
  ];

  for (const search of testQueries) {
    console.log(`\n--- Searching for: "${search}" ---`);
    
    // Normalize search
    const normalizedSearch = search.trim().replace(/\s+/g, ' ');
    
    // Create stemmed version
    const stemmedSearch = normalizedSearch
      .replace(/[иы]$/, '')
      .replace(/ей$/, '')
      .replace(/ами$/, '')
      .replace(/ах$/, '')
      .replace(/ом$/, '')
      .replace(/ами$/, '');

    console.log(`Normalized: "${normalizedSearch}", Stemmed: "${stemmedSearch}"`);

    const results = await prisma.product.findMany({
      where: {
        status: 'ACTIVE',
        category: { isActive: true },
        OR: [
          { sku: { contains: normalizedSearch, mode: 'insensitive' } },
          { slug: { contains: normalizedSearch, mode: 'insensitive' } },
          { translations: { some: { name: { contains: normalizedSearch, mode: 'insensitive' } } } },
          { translations: { some: { name: { contains: stemmedSearch, mode: 'insensitive' } } } },
          { translations: { some: { description: { contains: normalizedSearch, mode: 'insensitive' } } } },
          { translations: { some: { shortDescription: { contains: normalizedSearch, mode: 'insensitive' } } } },
        ],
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
