const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  try {
    const paymentId = '4c660582-d271-4a70-9f45-03dc61e9e5ab';
    
    const payment = await prisma.payment.findUnique({
      where: { providerPaymentId: paymentId },
      include: {
        order: { select: { orderNumber: true, status: true } },
      },
    });
    
    if (!payment) {
      console.log(`❌ Payment ${paymentId} not found`);
      return;
    }
    
    console.log('💰 Payment details:');
    console.log(`  ID: ${payment.providerPaymentId}`);
    console.log(`  Order: ${payment.order.orderNumber}`);
    console.log(`  Order Status: ${payment.order.status}`);
    console.log(`  Payment Status: ${payment.status}`);
    console.log(`  Amount: ${payment.amount} som`);
    console.log(`  Created: ${payment.createdAt}`);
    console.log(`  Completed: ${payment.completedAt || 'Not completed'}`);
    
    // Check webhook events
    const webhookEvents = await prisma.paymentWebhookEvent.findMany({
      where: { paymentId: payment.id },
      orderBy: { createdAt: 'desc' },
    });
    
    console.log(`\n📡 Webhook events (${webhookEvents.length}):`);
    webhookEvents.forEach((event) => {
      console.log(`  - Event ID: ${event.providerEventId}`);
      console.log(`    Type: ${event.eventType}`);
      console.log(`    Status: ${event.status}`);
      console.log(`    Created: ${event.createdAt}`);
      console.log('');
    });
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
