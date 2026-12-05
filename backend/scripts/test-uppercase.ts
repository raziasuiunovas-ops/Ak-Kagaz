import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function testUppercase() {
  console.log('Testing uppercase search...\n');

  const searches = ['ТЕТРАДИ', 'тетради', 'Тетради'];

  for (const search of searches) {
    console.log(`\n=== Search: "${search}" ===`);
    
    const results = await prisma.product.findMany({
      where: {
        status: 'ACTIVE',
        translations: { 
          some: { 
            name: { contains: search, mode: 'insensitive' } 
          } 
        },
      },
      include: {
        translations: { where: { locale: 'ru' } },
      },
      take: 3,
    });

    console.log(`Found: ${results.length}`);
    results.forEach(p => {
      console.log(`  - ${p.translations[0]?.name}`);
    });

    // Test with stemming
    const stemmed = search.toLowerCase().replace(/[иы]$/, '');
    console.log(`Stemmed: "${stemmed}"`);
    
    const stemResults = await prisma.product.findMany({
      where: {
        status: 'ACTIVE',
        translations: { 
          some: { 
            name: { contains: stemmed, mode: 'insensitive' } 
          } 
        },
      },
      include: {
        translations: { where: { locale: 'ru' } },
      },
      take: 3,
    });

    console.log(`Stemmed found: ${stemResults.length}`);
    stemResults.forEach(p => {
      console.log(`  - ${p.translations[0]?.name}`);
    });
  }

  await prisma.$disconnect();
}

testUppercase().catch(console.error);
