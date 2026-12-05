import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function testSearch() {
  console.log('=== TESTING SEARCH FUNCTIONALITY ===\n');

  // Test 1: Count all products
  const totalProducts = await prisma.product.count();
  console.log(`Total products in DB: ${totalProducts}`);

  // Test 2: Count ACTIVE products
  const activeProducts = await prisma.product.count({
    where: { status: 'ACTIVE' },
  });
  console.log(`ACTIVE products: ${activeProducts}`);

  // Test 3: Get sample product names
  console.log('\n=== Sample Products (first 5) ===');
  const sampleProducts = await prisma.product.findMany({
    take: 5,
    include: {
      translations: { where: { locale: 'ru' } },
      category: true,
    },
  });

  sampleProducts.forEach((p, i) => {
    const ruName = p.translations.find(t => t.locale === 'ru')?.name || 'NO NAME';
    console.log(`${i + 1}. SKU: ${p.sku}, Name: ${ruName}, Status: ${p.status}, Category: ${p.category.slug}`);
  });

  // Test 4: Search for "тетради"
  console.log('\n=== Search Test: "тетради" ===');
  const search = 'тетради';
  
  const searchResults = await prisma.product.findMany({
    where: {
      status: 'ACTIVE',
      category: { isActive: true },
      OR: [
        { sku: { contains: search, mode: 'insensitive' } },
        { slug: { contains: search, mode: 'insensitive' } },
        { translations: { some: { name: { contains: search, mode: 'insensitive' } } } },
      ],
    },
    include: {
      translations: { where: { locale: 'ru' } },
    },
  });

  console.log(`Found ${searchResults.length} products for "${search}"`);
  searchResults.forEach((p, i) => {
    const ruName = p.translations.find(t => t.locale === 'ru')?.name || 'NO NAME';
    console.log(`${i + 1}. ${ruName}`);
  });

  // Test 5: Search partial "тет"
  console.log('\n=== Search Test: "тет" (partial) ===');
  const partialSearch = 'тет';
  
  const partialResults = await prisma.product.findMany({
    where: {
      status: 'ACTIVE',
      category: { isActive: true },
      OR: [
        { sku: { contains: partialSearch, mode: 'insensitive' } },
        { slug: { contains: partialSearch, mode: 'insensitive' } },
        { translations: { some: { name: { contains: partialSearch, mode: 'insensitive' } } } },
      ],
    },
    include: {
      translations: { where: { locale: 'ru' } },
    },
  });

  console.log(`Found ${partialResults.length} products for "${partialSearch}"`);
  partialResults.slice(0, 10).forEach((p, i) => {
    const ruName = p.translations.find(t => t.locale === 'ru')?.name || 'NO NAME';
    console.log(`${i + 1}. ${ruName}`);
  });

  // Test 6: Check for products with тетрад in description
  console.log('\n=== Products with "тетрад" in name ===');
  const tetradProducts = await prisma.productTranslation.findMany({
    where: {
      locale: 'ru',
      name: { contains: 'тетрад', mode: 'insensitive' },
    },
    include: {
      product: {
        include: {
          category: true,
        },
      },
    },
    take: 10,
  });

  console.log(`Found ${tetradProducts.length} product translations`);
  tetradProducts.forEach((pt, i) => {
    console.log(`${i + 1}. ${pt.name} (Status: ${pt.product.status}, Category Active: ${pt.product.category.isActive})`);
  });

  await prisma.$disconnect();
}

testSearch().catch((e) => {
  console.error('Error:', e);
  process.exit(1);
});
