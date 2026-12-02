const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  try {
    console.log('📊 Checking database...\n');
    
    // Check recent payments
    const payments = await prisma.payment.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        providerPaymentId: true,
        orderId: true,
        amount: true,
        status: true,
        createdAt: true,
      },
    });
    
    console.log('💰 Recent payments:');
    if (payments.length === 0) {
      console.log('  No payments found');
    } else {
      payments.forEach((p) => {
        console.log(`  - ID: ${p.providerPaymentId || p.id}`);
        console.log(`    Order: ${p.orderId}`);
        console.log(`    Amount: ${p.amount} som`);
        console.log(`    Status: ${p.status}`);
        console.log(`    Created: ${p.createdAt}`);
        console.log('');
      });
    }
    
    // Check recent orders
    const orders = await prisma.order.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        orderNumber: true,
        total: true,
        status: true,
        activePaymentId: true,
        createdAt: true,
      },
    });
    
    console.log('\n📦 Recent orders:');
    if (orders.length === 0) {
      console.log('  No orders found');
    } else {
      orders.forEach((o) => {
        console.log(`  - Order #${o.orderNumber}`);
        console.log(`    ID: ${o.id}`);
        console.log(`    Total: ${o.total} som`);
        console.log(`    Status: ${o.status}`);
        console.log(`    Active Payment: ${o.activePaymentId || 'none'}`);
        console.log(`    Created: ${o.createdAt}`);
        console.log('');
      });
    }
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
