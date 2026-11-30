import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function seedReviews() {
  console.log('🌱 Seeding reviews from 2GIS...');

  // Создаем или находим пользователей для отзывов
  const users = [
    {
      email: 'hoopruzbek.talant@2gis.local',
      firstName: 'Ноорузбек Талант',
    },
    {
      email: 'sezimay.baatyrova@2gis.local',
      firstName: 'Сезимай',
      lastName: 'Баатырова',
    },
    {
      email: 'aziza.akramzhan@2gis.local',
      firstName: 'Aziza',
      lastName: 'Akramzhan',
    },
  ];

  const createdUsers = [];
  
  for (const userData of users) {
    const user = await prisma.user.upsert({
      where: { email: userData.email },
      update: {},
      create: {
        email: userData.email,
        status: 'ACTIVE',
        emailVerified: true,
        profile: {
          create: {
            firstName: userData.firstName,
            lastName: userData.lastName || null,
          },
        },
      },
    });
    createdUsers.push(user);
  }

  console.log('✅ Created/found users');

  // Создаем отзывы
  const reviews = [
    {
      userId: createdUsers[0].id,
      rating: 5,
      title: null,
      comment: 'Эң жакшы',
      status: 'APPROVED' as const,
      createdAt: new Date('2025-11-12'),
    },
    {
      userId: createdUsers[1].id,
      rating: 5,
      title: null,
      comment: 'Приходите очень хороший магазин',
      status: 'APPROVED' as const,
      createdAt: new Date('2025-10-01'),
    },
    {
      userId: createdUsers[2].id,
      rating: 5,
      title: null,
      comment: '👍👍',
      status: 'APPROVED' as const,
      createdAt: new Date('2025-11-10'),
    },
  ];

  for (const reviewData of reviews) {
    await prisma.review.create({
      data: {
        ...reviewData,
        productId: null, // Общий отзыв о магазине, не привязан к конкретному товару
      },
    });
  }

  console.log('✅ Created 3 reviews from 2GIS');
  console.log('🎉 Seeding completed!');
}

seedReviews()
  .catch((e) => {
    console.error('❌ Error seeding reviews:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
