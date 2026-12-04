import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function checkPromotions() {
  try {
    console.log('🔍 Checking ProductPromotion records...\n');

    const all = await prisma.productPromotion.findMany({
      select: {
        id: true,
        nameRu: true,
        isActive: true,
        sortOrder: true,
      },
    });

    console.log(`Total promotions: ${all.length}`);
    console.log(`Active promotions: ${all.filter((p) => p.isActive).length}`);
    console.log(`Inactive promotions: ${all.filter((p) => !p.isActive).length}\n`);

    if (all.length === 0) {
      console.log('❌ No promotions found in database!');
      return;
    }

    console.log('📋 All promotions:');
    all.forEach((p, i) => {
      console.log(`${i + 1}. ${p.nameRu} - Active: ${p.isActive ? '✅' : '❌'} - Sort: ${p.sortOrder}`);
    });

    // If there are inactive promotions, offer to activate them
    const inactive = all.filter((p) => !p.isActive);
    if (inactive.length > 0) {
      console.log('\n⚠️ Found inactive promotions. Activating all...');

      await prisma.productPromotion.updateMany({
        where: { isActive: false },
        data: { isActive: true },
      });

      console.log('✅ All promotions activated!');

      // Check again
      const updated = await prisma.productPromotion.count({
        where: { isActive: true },
      });
      console.log(`\n✅ Total active promotions now: ${updated}`);
    }
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkPromotions();
