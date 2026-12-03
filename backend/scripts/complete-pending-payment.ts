/**
 * Скрипт для ручного завершения PENDING платежей (для тестирования)
 * Использование: npx ts-node scripts/complete-pending-payment.ts [paymentId]
 */

import { PrismaClient, PaymentStatus, TransactionType } from '@prisma/client';

const prisma = new PrismaClient();

async function completePendingPayment(paymentId?: string) {
  try {
    console.log('🔍 Searching for pending payments...\n');

    const whereClause = paymentId
      ? { providerPaymentId: paymentId }
      : {
          status: { in: [PaymentStatus.PENDING, PaymentStatus.PROCESSING] },
          createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) }, // Last hour
        };

    const payments = await prisma.payment.findMany({
      where: whereClause,
      include: { order: true },
      orderBy: { createdAt: 'desc' },
    });

    if (payments.length === 0) {
      console.log('❌ No pending payments found');
      return;
    }

    console.log(`📋 Found ${payments.length} payment(s):\n`);

    for (const payment of payments) {
      console.log(`Payment ID: ${payment.providerPaymentId}`);
      console.log(`Order: ${payment.order.orderNumber}`);
      console.log(`Amount: ${payment.amount} ${payment.currency}`);
      console.log(`Status: ${payment.status}`);
      console.log(`Created: ${payment.createdAt.toISOString()}\n`);
    }

    // If specific payment ID provided, complete only that one
    const paymentsToComplete = paymentId 
      ? payments.filter(p => p.providerPaymentId === paymentId)
      : payments;

    if (paymentsToComplete.length === 0) {
      console.log('❌ No payments to complete');
      return;
    }

    console.log(`⚙️ Completing ${paymentsToComplete.length} payment(s)...\n`);

    for (const payment of paymentsToComplete) {
      try {
        await prisma.$transaction(async (tx) => {
          // Update payment status
          await tx.payment.update({
            where: { id: payment.id },
            data: {
              status: PaymentStatus.COMPLETED,
              providerTransactionId: `manual-${Date.now()}`,
              completedAt: new Date(),
            },
          });

          // Create capture transaction
          await tx.paymentTransaction.create({
            data: {
              paymentId: payment.id,
              type: TransactionType.CAPTURE,
              amount: payment.amount,
              currency: payment.currency,
              providerTransactionId: `manual-${Date.now()}`,
              status: PaymentStatus.COMPLETED,
              metadata: JSON.stringify({ source: 'manual_completion', scriptRun: new Date().toISOString() }),
            },
          });

          // Update order status if pending
          if (payment.order.status === 'PENDING') {
            await tx.order.update({
              where: { id: payment.orderId },
              data: { status: 'CONFIRMED', activePaymentId: null },
            });

            await tx.orderStatusHistory.create({
              data: {
                orderId: payment.orderId,
                status: 'CONFIRMED',
                notes: 'Payment manually completed via script',
              },
            });
          }

          // Create webhook event for tracking
          await tx.paymentWebhookEvent.create({
            data: {
              paymentId: payment.id,
              provider: payment.provider,
              providerEventId: `manual-completion-${payment.id}-${Date.now()}`,
              eventType: 'manual_completion',
              status: 'COMPLETED',
              payload: JSON.stringify({ 
                completedBy: 'script',
                timestamp: new Date().toISOString(),
              }),
              processedAt: new Date(),
            },
          });
        });

        console.log(`✅ Payment ${payment.providerPaymentId} completed successfully`);
        console.log(`   Order ${payment.order.orderNumber} → CONFIRMED\n`);
      } catch (error) {
        console.error(`❌ Failed to complete payment ${payment.providerPaymentId}:`, error);
      }
    }

    console.log('✅ Done!');
  } catch (error) {
    console.error('❌ Error:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Get payment ID from command line args
const paymentId = process.argv[2];

if (paymentId) {
  console.log(`🎯 Completing specific payment: ${paymentId}\n`);
} else {
  console.log('🎯 Completing all recent pending payments\n');
}

completePendingPayment(paymentId).catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
