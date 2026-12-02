const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  console.log('🔍 Checking database state...\n');

  // Last orders
  console.log('📦 Last 3 orders:');
  const orders = await prisma.order.findMany({
    take: 3,
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      orderNumber: true,
      status: true,
      total: true,
      createdAt: true,
    },
  });
  console.table(orders);

  // Last payments
  console.log('\n💳 Last 3 payments:');
  const payments = await prisma.payment.findMany({
    take: 3,
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      orderId: true,
      status: true,
      amount: true,
      providerPaymentId: true,
      createdAt: true,
      completedAt: true,
    },
  });
  console.table(payments);

  // Webhook events
  console.log('\n🔔 Webhook events count:');
  const webhookCount = await prisma.paymentWebhookEvent.count();
  console.log(`Total: ${webhookCount}`);

  if (webhookCount > 0) {
    console.log('\n📨 Last 3 webhook events:');
    const webhooks = await prisma.paymentWebhookEvent.findMany({
      take: 3,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        paymentId: true,
        eventType: true,
        status: true,
        processedAt: true,
      },
    });
    console.table(webhooks);
  } else {
    console.log('❌ NO WEBHOOK EVENTS FOUND - This is the problem!');
    console.log('Finik webhook is NOT being received or processed.');
  }
}

main()
  .catch((e) => {
    console.error('Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
