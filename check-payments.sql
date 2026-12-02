SELECT id, "providerPaymentId", "orderId", amount, status, "createdAt" 
FROM payments 
ORDER BY "createdAt" DESC 
LIMIT 5;
