/**
 * Test script for repeat purchases functionality
 * Run with: npx ts-node scripts/test-repeat-purchases.ts <userId>
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function testRepeatPurchases(userId: string) {
  console.log(`\n🔍 Testing repeat purchases for user: ${userId}\n`);

  // Check user exists
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, fullName: true },
  });

  if (!user) {
    console.error('❌ User not found');
    process.exit(1);
  }

  console.log(`✅ User: ${user.fullName || user.email}\n`);

  // Count paid orders
  const paidOrdersCount = await prisma.order.count({
    where: {
      userId,
      status: { in: ['DELIVERED', 'SHIPPED', 'READY', 'PROCESSING'] },
      payments: {
        some: {
          status: 'COMPLETED',
        },
      },
    },
  });

  console.log(`📦 Paid orders count: ${paidOrdersCount}`);

  if (paidOrdersCount < 3) {
    console.log('⚠️  User has less than 3 paid orders - section will NOT show');
    return;
  }

  console.log('✅ User has 3+ paid orders - section will show\n');

  // Get delivered orders with products
  const orders = await prisma.order.findMany({
    where: {
      userId,
      status: { in: ['DELIVERED'] },
      payments: {
        some: {
          status: 'COMPLETED',
        },
      },
    },
    include: {
      items: {
        where: { product: { status: 'ACTIVE', category: { isActive: true } } },
        include: {
          product: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
      payments: {
        select: {
          status: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  console.log(`📋 Delivered orders: ${orders.length}\n`);

  // Count product frequency
  const productFrequency = new Map<string, { name: string; count: number }>();

  for (const order of orders) {
    for (const item of order.items) {
      const existing = productFrequency.get(item.productId);
      if (existing) {
        existing.count += 1;
      } else {
        productFrequency.set(item.productId, {
          name: item.product.name,
          count: 1,
        });
      }
    }
  }

  console.log('🛍️  Products for repeat purchase:\n');
  
  const sorted = Array.from(productFrequency.entries())
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 12);

  sorted.forEach(([productId, data], index) => {
    console.log(`${index + 1}. ${data.name} (bought ${data.count} time${data.count > 1 ? 's' : ''})`);
  });

  if (sorted.length === 0) {
    console.log('⚠️  No active products found in delivered orders');
  }
}

const userId = process.argv[2];

if (!userId) {
  console.error('Usage: npx ts-node scripts/test-repeat-purchases.ts <userId>');
  process.exit(1);
}

testRepeatPurchases(userId)
  .then(() => {
    console.log('\n✅ Test completed');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Error:', error);
    process.exit(1);
  })
  .finally(() => {
    prisma.$disconnect();
  });
