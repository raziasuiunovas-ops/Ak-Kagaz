const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL || 'postgresql://neondb_owner:npg_fVHyGYK5hX2R@ep-plain-glade-b9wz45ad-pooler.c-7.eu-central-1.aws.neon.tech/neondb?channel_binding=require&sslmode=require'
    }
  }
});

async function fixImageUrl() {
  try {
    const storeInfo = await prisma.storeInfo.findUnique({
      where: { key: 'main' },
    });

    if (!storeInfo) {
      console.log('❌ Store info не найдена');
      return;
    }

    console.log('📋 Текущий imageUrl:', storeInfo.imageUrl);

    if (storeInfo.imageUrl && storeInfo.imageUrl.includes('neon.tech')) {
      // Extract filename from S3 URL
      const urlParts = storeInfo.imageUrl.split('/');
      const filename = urlParts[urlParts.length - 1];
      
      // Create proxy URL
      const proxyUrl = `/api/store-info/image/${filename}`;
      
      console.log('🔄 Обновляем на proxy URL:', proxyUrl);

      await prisma.storeInfo.update({
        where: { key: 'main' },
        data: { imageUrl: proxyUrl },
      });

      console.log('✅ Image URL обновлен!');
      console.log('✅ Теперь изображение будет отдаваться через backend proxy');
    } else {
      console.log('⚠️  Image URL уже использует proxy или имеет другой формат');
    }

  } catch (error) {
    console.error('❌ Ошибка:', error);
  } finally {
    await prisma.$disconnect();
  }
}

fixImageUrl();
