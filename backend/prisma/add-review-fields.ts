import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  try {
    console.log('Adding authorName column...');
    await prisma.$executeRawUnsafe(`
      ALTER TABLE "reviews" ADD COLUMN IF NOT EXISTS "authorName" TEXT
    `);
    
    console.log('Adding source column...');
    await prisma.$executeRawUnsafe(`
      ALTER TABLE "reviews" ADD COLUMN IF NOT EXISTS "source" TEXT DEFAULT 'Вживую'
    `);
    
    console.log('Updating existing reviews with authorName...');
    await prisma.$executeRawUnsafe(`
      UPDATE "reviews" r
      SET "authorName" = COALESCE(
        (SELECT up."firstName" || ' ' || COALESCE(up."lastName", '')
         FROM "users" u
         LEFT JOIN "user_profiles" up ON u.id = up."userId"
         WHERE u.id = r."userId"
         LIMIT 1
        ),
        'Аноним'
      )
      WHERE "authorName" IS NULL
    `);
    
    console.log('Making authorName required...');
    await prisma.$executeRawUnsafe(`
      ALTER TABLE "reviews" ALTER COLUMN "authorName" SET NOT NULL
    `);
    
    console.log('✅ Migration completed successfully!');
  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
