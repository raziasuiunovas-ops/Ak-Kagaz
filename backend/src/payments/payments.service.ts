import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PaymentMethod, PaymentProvider, PaymentStatus, Prisma, TransactionType } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../common/services/prisma.service';
import { TelegramService } from '../notifications/telegram.service';
import { signFinikRequest, verifyFinikRequest } from './finik-signature';

interface FinikWebhook {
  id?: unknown;
  transactionId?: unknown;
  status?: unknown;
  amount?: unknown;
  currency?: unknown;
  transactionDate?: unknown;
  fields?: { amount?: unknown; paymentId?: unknown };
}

const FINIK_PUBLIC_KEYS = {
  production: `-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAuF/PUmhMPPidcMxhZBPb\nBSGJoSphmCI+h6ru8fG8guAlcPMVlhs+ThTjw2LHABvciwtpj51ebJ4EqhlySPyT\nhqSfXI6Jp5dPGJNDguxfocohaz98wvT+WAF86DEglZ8dEsfoumojFUy5sTOBdHEu\ng94B4BbrJvjmBa1YIx9Azse4HFlWhzZoYPgyQpArhokeHOHIN2QFzJqeriANO+wV\naUMta2AhRVZHbfyJ36XPhGO6A5FYQWgjzkI65cxZs5LaNFmRx6pjnhjIeVKKgF99\n4OoYCzhuR9QmWkPl7tL4Kd68qa/xHLz0Psnuhm0CStWOYUu3J7ZpzRK8GoEXRcr8\ntQIDAQAB\n-----END PUBLIC KEY-----`,
  beta: `-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAwlrlKz/8gLWd1ARWGA/8\no3a3Qy8G+hPifyqiPosiTY6nCHovANMIJXk6DH4qAqqZeLu8pLGxudkPbv8dSyG7\nF9PZEAryMPzjoB/9P/F6g0W46K/FHDtwTM3YIVvstbEbL19m8yddv/xCT9JPPJTb\nLsSTVZq5zCqvKzpupwlGS3Q3oPyLAYe+ZUn4Bx2J1WQrBu3b08fNaR3E8pAkCK27\nJqFnP0eFfa817VCtyVKcFHb5ij/D0eUP519Qr/pgn+gsoG63W4pPHN/pKwQUUiAy\nuLSHqL5S2yu1dffyMcMVi9E/Q2HCTcez5OvOllgOtkNYHSv9pnrMRuws3u87+hNT\nZwIDAQAB\n-----END PUBLIC KEY-----`,
} as const;

function resolveFinikEnvironment(value: string | undefined, nodeEnv?: string): 'beta' | 'production' {
  const normalized = value?.trim().toLowerCase();
  if (!normalized && nodeEnv?.trim().toLowerCase() === 'production') {
    throw new BadRequestException('FINIK_ENV must be set to beta or production');
  }
  if (!normalized) return 'beta';
  if (['beta', 'test', 'testing', 'sandbox', 'development', 'dev'].includes(normalized)) return 'beta';
  if (['production', 'prod', 'live'].includes(normalized)) return 'production';
  throw new BadRequestException('Finik environment is not configured');
}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly telegram: TelegramService,
  ) {}

  async createFinikPayment(orderId: string, userId: string, locale: 'ru' | 'ky') {
    let order = await this.prisma.order.findFirst({ where: { id: orderId, userId } });
    if (!order) throw new NotFoundException('Order not found');
    if (order.status !== 'PENDING') throw new BadRequestException('Order is not eligible for payment');
    if (order.currency !== 'KGS' || Number(order.total) <= 0) {
      throw new BadRequestException('Order currency or total is not supported');
    }

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      const expired = await tx.payment.findMany({
        where: { orderId, provider: PaymentProvider.FINIK, status: { in: [PaymentStatus.PENDING, PaymentStatus.PROCESSING] }, expiresAt: { lte: now } },
        select: { providerPaymentId: true },
      });
      if (!expired.length) return;
      const expiredIds = expired.flatMap((payment) => payment.providerPaymentId ? [payment.providerPaymentId] : []);
      await tx.payment.updateMany({
        where: { orderId, provider: PaymentProvider.FINIK, status: { in: [PaymentStatus.PENDING, PaymentStatus.PROCESSING] }, expiresAt: { lte: now } },
        data: { status: PaymentStatus.CANCELLED, failureReason: 'Payment link expired' },
      });
      await tx.order.updateMany({ where: { id: orderId, activePaymentId: { in: expiredIds } }, data: { activePaymentId: null } });
    });
    order = await this.prisma.order.findFirst({ where: { id: orderId, userId } });
    if (!order || order.status !== 'PENDING') throw new BadRequestException('Order is not eligible for payment');
    const latestFinikPayment = await this.prisma.payment.findFirst({
      where: { orderId, provider: PaymentProvider.FINIK },
      orderBy: { createdAt: 'desc' },
    });
    if (latestFinikPayment?.status === PaymentStatus.CANCELLED && latestFinikPayment.failureReason === 'Payment link expired') {
      throw new BadRequestException('Payment status must be confirmed by the store before another attempt');
    }
    const active = order.activePaymentId
      ? await this.prisma.payment.findUnique({ where: { providerPaymentId: order.activePaymentId } })
      : null;
    if (active) {
      const url = this.readPaymentUrl(active.metadata);
      if ((active.status === PaymentStatus.PENDING || active.status === PaymentStatus.PROCESSING) && active.expiresAt && active.expiresAt > now && url) {
        return { paymentId: active.providerPaymentId, paymentUrl: url };
      }
      throw new BadRequestException('An order payment is already being prepared');
    }
    if (await this.prisma.payment.findFirst({ where: { orderId, status: PaymentStatus.COMPLETED } })) {
      throw new BadRequestException('Order has already been paid');
    }

    const env = resolveFinikEnvironment(this.config.get<string>('FINIK_ENV'), this.config.get<string>('NODE_ENV'));
    const apiKey = this.config.get<string>('FINIK_API_KEY')?.trim();
    const privateKey = this.config.get<string>('FINIK_PRIVATE_KEY')?.replace(/\\n/g, '\n').trim();
    const accountId = this.config.get<string>('FINIK_ACCOUNT_ID')?.trim();
    if (!apiKey || !privateKey || !accountId) throw new BadGatewayException('Finik is not configured');

    const siteUrl = this.config.get<string>('NEXT_PUBLIC_SITE_URL') || this.config.get<string>('FRONTEND_URL');
    if (!siteUrl || new URL(siteUrl).protocol !== 'https:') {
      throw new BadGatewayException('Payment service is not available');
    }
    const baseUrl = env === 'beta' ? 'https://beta.api.acquiring.averspay.kg' : 'https://api.acquiring.averspay.kg';
    const paymentId = randomUUID();
    const orderTotal = Number(order.total);
    
    // Для тестирования используем 1 сом
    const testAmount = 1;
    const paymentAmount = testAmount; // Сумма которую сохраняем в БД и отправляем в Finik
    
    const body: Record<string, unknown> = {
      Amount: paymentAmount,
      Currency: 'KGS',
      CardType: 'FINIK_QR',
      PaymentId: paymentId,
      RedirectUrl: `${siteUrl.replace(/\/$/, '')}/payment/success`,
      Lang: locale,
      Data: {
        accountId,
        name_en: 'AK KAGAZ',
        webhookUrl: `${siteUrl.replace(/\/$/, '')}/api/payments/webhook/finik`,
        description: `Order ${order.orderNumber}`,
        startDate: now.getTime(),
        endDate: now.getTime() + 30 * 60 * 1000,
      },
    };
    
    this.logger.log(`🔗 Finik payment URLs:`);
    this.logger.log(`   RedirectUrl: ${body.RedirectUrl}`);
    this.logger.log(`   WebhookUrl: ${(body.Data as any).webhookUrl}`);

    const timestamp = Date.now().toString();
    const host = new URL(baseUrl).host;
    const signature = signFinikRequest({
      httpMethod: 'POST',
      path: '/v1/payment',
      headers: { Host: host, 'x-api-key': apiKey, 'x-api-timestamp': timestamp },
      queryStringParameters: null,
      body,
    }, privateKey);

    const reservation = await this.prisma.order.updateMany({
      where: { id: orderId, userId, status: 'PENDING', activePaymentId: null },
      data: { activePaymentId: paymentId },
    });
    if (reservation.count !== 1) {
      const latest = await this.prisma.order.findFirst({ where: { id: orderId, userId } });
      const existing = latest?.activePaymentId
        ? await this.prisma.payment.findUnique({ where: { providerPaymentId: latest.activePaymentId } })
        : null;
      const url = this.readPaymentUrl(existing?.metadata ?? null);
      if (existing && url) return { paymentId: existing.providerPaymentId, paymentUrl: url };
      throw new BadRequestException('An order payment is already being prepared');
    }

    let payment;
    try {
      payment = await this.prisma.payment.create({
        data: {
          orderId,
          provider: PaymentProvider.FINIK,
          method: PaymentMethod.ONLINE_TRANSFER,
          amount: paymentAmount, // Используем тестовую сумму
          currency: 'KGS',
          status: PaymentStatus.PROCESSING,
          providerPaymentId: paymentId,
          expiresAt: new Date(now.getTime() + 30 * 60 * 1000),
          transactions: { create: { type: TransactionType.AUTHORIZATION, amount: paymentAmount, currency: 'KGS', status: PaymentStatus.PROCESSING } },
        },
      });
    } catch (error) {
      await this.prisma.order.updateMany({ where: { id: orderId, activePaymentId: paymentId }, data: { activePaymentId: null } });
      throw error;
    }

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/v1/payment`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', host, 'x-api-key': apiKey, 'x-api-timestamp': timestamp, signature },
        body: JSON.stringify(body),
        redirect: 'manual',
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      this.logger.warn(`Finik request did not return a definitive response for payment ${payment.id}`);
      throw new BadGatewayException('Payment provider is temporarily unavailable');
    }

    const location = response.headers.get('location');
    // Finik может вернуть https://qr.finik или https://qr.finik.kg
    const isValidFinikUrl = location && (
      new URL(location).origin === 'https://qr.finik' || 
      new URL(location).origin === 'https://qr.finik.kg' ||
      new URL(location).hostname.endsWith('.finik.kg')
    );
    
    if (response.status !== 302 || !isValidFinikUrl) {
      await this.prisma.$transaction([
        this.prisma.payment.update({ where: { id: payment.id }, data: { status: PaymentStatus.FAILED, failedAt: new Date(), failureReason: 'Provider rejected payment initialization' } }),
        this.prisma.order.updateMany({ where: { id: orderId, activePaymentId: paymentId }, data: { activePaymentId: null } }),
      ]);
      this.logger.warn(`Finik rejected payment initialization (${response.status}, location: ${location}) for payment ${payment.id}`);
      throw new BadGatewayException('Payment provider could not prepare the payment');
    }

    await this.prisma.$transaction([
      this.prisma.payment.update({ where: { id: payment.id }, data: { status: PaymentStatus.PENDING, metadata: JSON.stringify({ paymentUrl: location }) } }),
      this.prisma.paymentTransaction.updateMany({ where: { paymentId: payment.id, type: TransactionType.AUTHORIZATION }, data: { status: PaymentStatus.PENDING } }),
    ]);
    return { paymentId, paymentUrl: location };
  }

  async getPublicStatus(paymentId: string) {
    let payment = await this.prisma.payment.findUnique({
      where: { providerPaymentId: paymentId },
      select: { id: true, providerPaymentId: true, orderId: true, order: { select: { orderNumber: true } }, amount: true, currency: true, status: true, completedAt: true, expiresAt: true, failureReason: true },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    if ((payment.status === PaymentStatus.PENDING || payment.status === PaymentStatus.PROCESSING) && payment.expiresAt && payment.expiresAt <= new Date()) {
      const expiredUpdate = await this.prisma.payment.updateMany({
        where: { id: payment.id, status: { in: [PaymentStatus.PENDING, PaymentStatus.PROCESSING] }, expiresAt: { lte: new Date() } },
        data: { status: PaymentStatus.CANCELLED, failureReason: 'Payment link expired' },
      });
      if (expiredUpdate.count > 0 && payment.providerPaymentId) {
        await this.prisma.order.updateMany({ where: { id: payment.orderId, activePaymentId: payment.providerPaymentId }, data: { activePaymentId: null } });
      }
      payment = await this.prisma.payment.findUnique({
        where: { providerPaymentId: paymentId },
        select: { id: true, providerPaymentId: true, orderId: true, order: { select: { orderNumber: true } }, amount: true, currency: true, status: true, completedAt: true, expiresAt: true, failureReason: true },
      });
      if (!payment) throw new NotFoundException('Payment not found');
    }
    return { paymentId: payment.providerPaymentId, orderId: payment.orderId, orderNumber: payment.order.orderNumber, amount: Number(payment.amount), currency: payment.currency, status: payment.status, completedAt: payment.completedAt };
  }

  async handleFinikWebhook(
    body: FinikWebhook,
    headers: Record<string, string | string[] | undefined>,
    host: string,
    path: string,
    query: Record<string, string | string[] | undefined>,
  ) {
    this.logger.log('🔔 Finik webhook received');
    this.logger.log('Body:', JSON.stringify(body));
    this.logger.log('Headers:', JSON.stringify(headers));
    
    const normalizedHeaders = Object.fromEntries(Object.entries(headers).flatMap(([key, value]) =>
      value === undefined ? [] : [[key.toLowerCase(), Array.isArray(value) ? value.join(',') : value]],
    ));
    const signature = normalizedHeaders.signature;
    const timestamp = normalizedHeaders['x-api-timestamp'];
    
    this.logger.log('🔐 Checking signature...');
    let env: 'beta' | 'production';
    try {
      env = resolveFinikEnvironment(this.config.get<string>('FINIK_ENV'), this.config.get<string>('NODE_ENV'));
      this.logger.log(`📍 Environment: ${env}`);
    } catch (error) {
      this.logger.error('❌ Failed to resolve Finik environment:', error);
      throw new UnauthorizedException('Invalid payment notification');
    }
    
    if (!signature || !timestamp) {
      this.logger.error('❌ Missing signature or timestamp');
      throw new UnauthorizedException('Invalid payment notification');
    }
    
    const timestampValue = Number(timestamp);
    if (!Number.isFinite(timestampValue) || Math.abs(Date.now() - timestampValue) > 5 * 60 * 1000) {
      this.logger.error('❌ Invalid or expired timestamp');
      throw new UnauthorizedException('Invalid payment notification');
    }

    const requestHeaders = Object.fromEntries(Object.entries(normalizedHeaders).map(([key, value]) => [key === 'host' ? 'Host' : key, value]));
    const queryStringParameters = Object.fromEntries(Object.entries(query).map(([key, value]) => [key, Array.isArray(value) ? value.join(',') : value]));
    
    this.logger.log('🔍 Verifying signature...');
    const verified = verifyFinikRequest({
      httpMethod: 'POST',
      path,
      headers: requestHeaders,
      queryStringParameters,
      body: body as Record<string, unknown>,
    }, FINIK_PUBLIC_KEYS[env], signature);
    
    if (!verified) {
      this.logger.error('❌ Signature verification failed');
      throw new UnauthorizedException('Invalid payment notification');
    }
    this.logger.log('✅ Signature verified');

    const paymentId = typeof body.fields?.paymentId === 'string' ? body.fields.paymentId : '';
    const transactionId = typeof body.transactionId === 'string' ? body.transactionId : '';
    const eventId = typeof body.id === 'string' ? body.id : transactionId;
    const normalizedStatus = typeof body.status === 'string' ? body.status.toLowerCase() : '';
    
    this.logger.log(`📋 Webhook data: paymentId=${paymentId}, transactionId=${transactionId}, status=${normalizedStatus}`);
    
    if (!eventId) {
      this.logger.error('❌ Missing event ID');
      throw new BadRequestException('Unsupported payment notification');
    }
    
    // Finik может отправлять "success" или "succeeded"
    if (normalizedStatus !== 'success' && normalizedStatus !== 'succeeded') {
      this.logger.log(`⚠️ Non-success status: ${normalizedStatus}`);
      const linkedPayment = paymentId
        ? await this.prisma.payment.findUnique({ where: { providerPaymentId: paymentId }, select: { id: true } })
        : null;
      try {
        await this.prisma.paymentWebhookEvent.create({
          data: { paymentId: linkedPayment?.id, provider: PaymentProvider.FINIK, providerEventId: eventId, eventType: 'unrecognized_status', status: 'COMPLETED', payload: JSON.stringify(body), processedAt: new Date() },
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return { success: true };
        throw error;
      }
      return { success: true };
    }
    
    if (!paymentId || !transactionId) {
      this.logger.error('❌ Missing paymentId or transactionId');
      throw new BadRequestException('Unsupported payment notification');
    }
    
    this.logger.log(`🔍 Looking for payment: ${paymentId}`);

    const payment = await this.prisma.payment.findUnique({ where: { providerPaymentId: paymentId }, include: { order: true } });
    
    if (!payment || payment.provider !== PaymentProvider.FINIK) {
      this.logger.error(`❌ Payment not found or wrong provider: ${paymentId}`);
      throw new NotFoundException('Payment not found');
    }
    
    this.logger.log(`✅ Found payment: ${payment.id} for order ${payment.order.orderNumber}`);
    
    const receivedAmount = Number(body.amount ?? body.fields?.amount ?? 0);
    const fieldAmount = Number(body.fields?.amount ?? body.amount ?? 0);
    const transactionTime = Number(body.transactionDate);
    const transactionIsInWindow = !Number.isFinite(transactionTime) || 
      (transactionTime >= payment.createdAt.getTime() && (!payment.expiresAt || transactionTime <= payment.expiresAt.getTime()));
    
    this.logger.log('💰 Payment validation:');
    this.logger.log(`  Received amount: ${receivedAmount}`);
    this.logger.log(`  Expected amount: ${Number(payment.amount)}`);
    this.logger.log(`  Field amount: ${fieldAmount}`);
    this.logger.log(`  Currency: ${body.currency}`);
    this.logger.log(`  Transaction time: ${transactionTime}`);
    this.logger.log(`  Transaction in window: ${transactionIsInWindow}`);
    this.logger.log(`  Payment status: ${payment.status}`);
    this.logger.log(`  Payment currency: ${payment.currency}, Order currency: ${payment.order.currency}`);
    
    // Проверяем что либо receivedAmount либо fieldAmount совпадает (Finik может отправлять по-разному)
    const amountMatches = (receivedAmount === Number(payment.amount)) || (fieldAmount === Number(payment.amount));
    
    if (!Number.isFinite(receivedAmount) && !Number.isFinite(fieldAmount)) {
      this.logger.error('❌ No valid amount received');
      throw new BadRequestException('Payment amount is missing');
    }
    
    if (!amountMatches) {
      this.logger.error(`❌ Amount mismatch: received ${receivedAmount} or ${fieldAmount}, expected ${Number(payment.amount)}`);
      throw new BadRequestException('Payment amount does not match the order');
    }
    
    if (body.currency !== undefined && body.currency !== 'KGS') {
      this.logger.error(`❌ Currency mismatch: received ${body.currency}, expected KGS`);
      throw new BadRequestException('Payment currency does not match');
    }
    
    if (!transactionIsInWindow) {
      this.logger.error(`❌ Transaction outside time window`);
      throw new BadRequestException('Transaction is outside the valid time window');
    }
    
    if (payment.currency !== payment.order.currency || payment.currency !== 'KGS') {
      this.logger.error(`❌ Payment/Order currency mismatch`);
      throw new BadRequestException('Payment currency configuration error');
    }
    
    this.logger.log('✅ Payment validation passed');
    this.logger.log(`🔄 Processing transaction for payment ${payment.id}...`);

    try {
      let orderUpdated = false;
      await this.prisma.$transaction(async (tx) => {
        const priorEvent = await tx.paymentWebhookEvent.findUnique({ where: { providerEventId: eventId } });
        if (priorEvent) {
          this.logger.log(`⚠️ Webhook event ${eventId} already processed`);
          return;
        }
        
        this.logger.log(`📝 Creating webhook event record...`);
        await tx.paymentWebhookEvent.create({
          data: { paymentId: payment.id, provider: PaymentProvider.FINIK, providerEventId: eventId, eventType: 'success', status: 'COMPLETED', payload: JSON.stringify(body), processedAt: new Date() },
        });
        
        if (payment.status === PaymentStatus.COMPLETED) {
          this.logger.log(`⚠️ Payment already completed`);
          return;
        }
        
        const expiredCancellation = payment.status === PaymentStatus.CANCELLED && payment.failureReason === 'Payment link expired';
        if (payment.status !== PaymentStatus.PENDING && payment.status !== PaymentStatus.PROCESSING && !expiredCancellation) {
          this.logger.error(`❌ Payment is no longer payable, status: ${payment.status}`);
          throw new BadRequestException('Payment is no longer payable');
        }
        
        this.logger.log(`💳 Updating payment status to COMPLETED...`);
        const changed = await tx.payment.updateMany({
          where: { id: payment.id, status: expiredCancellation ? PaymentStatus.CANCELLED : { in: [PaymentStatus.PENDING, PaymentStatus.PROCESSING] } },
          data: { status: PaymentStatus.COMPLETED, providerTransactionId: transactionId, completedAt: new Date() },
        });
        this.logger.log(`✅ Payment status updated, changed count: ${changed.count}`);
        
        if (changed.count === 0) {
          this.logger.warn(`⚠️ Payment not updated (possibly race condition)`);
          return;
        }
        
        this.logger.log(`📝 Creating capture transaction...`);
        await tx.paymentTransaction.create({
          data: { paymentId: payment.id, type: TransactionType.CAPTURE, amount: payment.amount, currency: payment.currency, providerTransactionId: transactionId, status: PaymentStatus.COMPLETED, metadata: JSON.stringify({ finikEventId: eventId }) },
        });
        if (payment.order.status === 'PENDING') {
          this.logger.log(`📦 Updating order ${payment.orderId} to CONFIRMED...`);
          await tx.order.update({ where: { id: payment.orderId }, data: { status: 'CONFIRMED', activePaymentId: null } });
          await tx.orderStatusHistory.create({ data: { orderId: payment.orderId, status: 'CONFIRMED', notes: 'Payment confirmed by Finik' } });
          orderUpdated = true;
          this.logger.log(`✅ Order ${payment.orderId} status updated to CONFIRMED`);
        }
      });
      
      this.logger.log(`✅ Transaction completed successfully`);
      
      // Отправляем уведомление в Telegram после успешной оплаты
      if (orderUpdated) {
        this.logger.log(`📱 Sending Telegram notification for order ${payment.orderId}`);
        this.sendOrderTelegramNotification(payment.orderId).catch((error) => {
          this.logger.error(`❌ Failed to send Telegram notification for order ${payment.orderId}`, error);
        });
      } else {
        this.logger.log(`⚠️ Order was not updated, skipping Telegram notification`);
      }
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        this.logger.log(`⚠️ Duplicate webhook event (already processed)`);
        return { success: true };
      }
      this.logger.error(`❌ Error processing webhook:`, error);
      throw error;
    }
    
    this.logger.log(`🎉 Webhook processed successfully!`);
    return { success: true };
  }

  async create(dto: { orderId: string; provider?: PaymentProvider; method?: PaymentMethod }) {
    if (dto.provider === PaymentProvider.FINIK) throw new BadRequestException('Use the Finik payment flow');
    throw new BadRequestException('Payment provider is not available');
  }

  async findOne(id: string) {
    const payment = await this.prisma.payment.findUnique({ where: { id }, include: { order: { include: { user: { select: { id: true } } } }, transactions: { orderBy: { createdAt: 'desc' } }, webhookEvents: { orderBy: { createdAt: 'desc' }, take: 10 } } });
    if (!payment) throw new NotFoundException('Payment not found');
    return payment;
  }

  async findByOrder(orderId: string) {
    return this.prisma.payment.findMany({ where: { orderId }, include: { transactions: { orderBy: { createdAt: 'desc' } } }, orderBy: { createdAt: 'desc' } });
  }

  private readPaymentUrl(metadata: string | null): string | null {
    if (!metadata) return null;
    try {
      const url = JSON.parse(metadata).paymentUrl;
      if (typeof url !== 'string') return null;
      
      // Проверяем что это валидный URL от Finik
      const parsed = new URL(url);
      const isValidFinikUrl = parsed.origin === 'https://qr.finik' || 
                             parsed.origin === 'https://qr.finik.kg' ||
                             parsed.hostname.endsWith('.finik.kg');
      
      return isValidFinikUrl ? url : null;
    } catch { return null; }
  }

  /**
   * Проверка статуса платежа напрямую через Finik API
   * Используется как fallback если webhook не пришел
   */
  async checkFinikPaymentStatus(paymentId: string): Promise<{ status: string; completed: boolean }> {
    this.logger.log(`🔍 Checking Finik payment status for: ${paymentId}`);
    
    const payment = await this.prisma.payment.findUnique({
      where: { providerPaymentId: paymentId },
      include: { order: true },
    });
    
    if (!payment) {
      this.logger.error(`❌ Payment not found: ${paymentId}`);
      throw new NotFoundException('Payment not found');
    }
    
    // Если платеж уже завершен, возвращаем статус
    if (payment.status === PaymentStatus.COMPLETED) {
      this.logger.log(`✅ Payment already completed: ${paymentId}`);
      return { status: 'COMPLETED', completed: true };
    }
    
    // Если платеж отменен или провален, не проверяем
    if (payment.status === PaymentStatus.CANCELLED || payment.status === PaymentStatus.FAILED) {
      this.logger.log(`⚠️ Payment ${paymentId} has final status: ${payment.status}`);
      return { status: payment.status, completed: false };
    }
    
    const env = resolveFinikEnvironment(this.config.get<string>('FINIK_ENV'), this.config.get<string>('NODE_ENV'));
    const apiKey = this.config.get<string>('FINIK_API_KEY')?.trim();
    const privateKey = this.config.get<string>('FINIK_PRIVATE_KEY')?.replace(/\\n/g, '\n').trim();
    
    if (!apiKey || !privateKey) {
      this.logger.error('❌ Finik credentials not configured');
      throw new BadGatewayException('Finik is not configured');
    }
    
    const baseUrl = env === 'beta' ? 'https://beta.api.acquiring.averspay.kg' : 'https://api.acquiring.averspay.kg';
    const timestamp = Date.now().toString();
    const host = new URL(baseUrl).host;
    
    // Создаем подпись для GET запроса
    const signature = signFinikRequest({
      httpMethod: 'GET',
      path: `/v1/payment/${paymentId}`,
      headers: { Host: host, 'x-api-key': apiKey, 'x-api-timestamp': timestamp },
      queryStringParameters: null,
      body: null,
    }, privateKey);
    
    try {
      this.logger.log(`📡 Requesting payment status from Finik API...`);
      const response = await fetch(`${baseUrl}/v1/payment/${paymentId}`, {
        method: 'GET',
        headers: {
          'Host': host,
          'x-api-key': apiKey,
          'x-api-timestamp': timestamp,
          'signature': signature,
        },
        signal: AbortSignal.timeout(10_000),
      });
      
      if (!response.ok) {
        this.logger.error(`❌ Finik API returned error: ${response.status}`);
        return { status: payment.status, completed: false };
      }
      
      const data = await response.json();
      this.logger.log(`📋 Finik API response:`, JSON.stringify(data));
      
      // Проверяем статус из ответа
      const finikStatus = typeof data.status === 'string' ? data.status.toLowerCase() : '';
      const isSuccess = finikStatus === 'success' || finikStatus === 'succeeded' || finikStatus === 'completed';
      
      if (isSuccess && data.transactionId) {
        this.logger.log(`✅ Payment confirmed by Finik API, processing...`);
        
        // Обрабатываем платеж напрямую, минуя webhook (у нас уже есть подтверждение от API)
        try {
          let orderUpdated = false;
          await this.prisma.$transaction(async (tx) => {
            // Создаем специальное событие для API check
            const eventId = `api-check-${paymentId}-${Date.now()}`;
            const priorEvent = await tx.paymentWebhookEvent.findUnique({ where: { providerEventId: eventId } });
            if (priorEvent) {
              this.logger.log(`⚠️ API check event ${eventId} already processed`);
              return;
            }
            
            this.logger.log(`📝 Creating API check event record...`);
            await tx.paymentWebhookEvent.create({
              data: { 
                paymentId: payment.id, 
                provider: PaymentProvider.FINIK, 
                providerEventId: eventId, 
                eventType: 'api_check', 
                status: 'COMPLETED', 
                payload: JSON.stringify(data), 
                processedAt: new Date() 
              },
            });
            
            if (payment.status === PaymentStatus.COMPLETED) {
              this.logger.log(`⚠️ Payment already completed`);
              return;
            }
            
            const expiredCancellation = payment.status === PaymentStatus.CANCELLED && payment.failureReason === 'Payment link expired';
            if (payment.status !== PaymentStatus.PENDING && payment.status !== PaymentStatus.PROCESSING && !expiredCancellation) {
              this.logger.error(`❌ Payment is no longer payable, status: ${payment.status}`);
              return;
            }
            
            this.logger.log(`💳 Updating payment status to COMPLETED...`);
            const changed = await tx.payment.updateMany({
              where: { id: payment.id, status: expiredCancellation ? PaymentStatus.CANCELLED : { in: [PaymentStatus.PENDING, PaymentStatus.PROCESSING] } },
              data: { status: PaymentStatus.COMPLETED, providerTransactionId: data.transactionId, completedAt: new Date() },
            });
            this.logger.log(`✅ Payment status updated, changed count: ${changed.count}`);
            
            if (changed.count === 0) {
              this.logger.warn(`⚠️ Payment not updated (possibly race condition)`);
              return;
            }
            
            this.logger.log(`📝 Creating capture transaction...`);
            await tx.paymentTransaction.create({
              data: { 
                paymentId: payment.id, 
                type: TransactionType.CAPTURE, 
                amount: payment.amount, 
                currency: payment.currency, 
                providerTransactionId: data.transactionId, 
                status: PaymentStatus.COMPLETED, 
                metadata: JSON.stringify({ source: 'api_check' }) 
              },
            });
            
            if (payment.order.status === 'PENDING') {
              this.logger.log(`📦 Updating order ${payment.orderId} to CONFIRMED...`);
              await tx.order.update({ 
                where: { id: payment.orderId }, 
                data: { status: 'CONFIRMED', activePaymentId: null } 
              });
              await tx.orderStatusHistory.create({ 
                data: { orderId: payment.orderId, status: 'CONFIRMED', notes: 'Payment confirmed by API check' } 
              });
              orderUpdated = true;
              this.logger.log(`✅ Order ${payment.orderId} status updated to CONFIRMED`);
            }
          });
          
          this.logger.log(`✅ Transaction completed successfully`);
          
          // Отправляем уведомление в Telegram после успешной оплаты
          if (orderUpdated) {
            this.logger.log(`📱 Sending Telegram notification for order ${payment.orderId}`);
            this.sendOrderTelegramNotification(payment.orderId).catch((error) => {
              this.logger.error(`❌ Failed to send Telegram notification for order ${payment.orderId}`, error);
            });
          }
          
          return { status: 'COMPLETED', completed: true };
        } catch (error) {
          this.logger.error(`❌ Error processing API check:`, error);
          return { status: payment.status, completed: false };
        }
      }
      
      this.logger.log(`⚠️ Payment not completed yet, status: ${finikStatus}`);
      return { status: payment.status, completed: false };
      
    } catch (error) {
      this.logger.error(`❌ Error checking Finik payment status:`, error);
      return { status: payment.status, completed: false };
    }
  }
  
  /**
   * Автоматическая проверка всех незавершенных платежей
   * Запускается периодически для обработки пропущенных вебхуков
   */
  async checkPendingPayments(): Promise<void> {
    this.logger.log(`🔄 Checking all pending payments...`);
    
    try {
      // Находим все платежи в статусе PENDING или PROCESSING, которые не истекли
      const pendingPayments = await this.prisma.payment.findMany({
        where: {
          provider: PaymentProvider.FINIK,
          status: { in: [PaymentStatus.PENDING, PaymentStatus.PROCESSING] },
          expiresAt: { gt: new Date() },
          createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) }, // Последний час
        },
        include: { order: true },
      });
      
      this.logger.log(`📋 Found ${pendingPayments.length} pending payments to check`);
      
      for (const payment of pendingPayments) {
        try {
          if (!payment.providerPaymentId) {
            this.logger.warn(`⚠️ Payment ${payment.id} has no providerPaymentId, skipping`);
            continue;
          }
          this.logger.log(`🔍 Checking payment ${payment.providerPaymentId}...`);
          await this.checkFinikPaymentStatus(payment.providerPaymentId);
          // Задержка между запросами чтобы не нагружать API
          await new Promise(resolve => setTimeout(resolve, 2000));
        } catch (error) {
          this.logger.error(`❌ Error checking payment ${payment.providerPaymentId}:`, error);
        }
      }
      
      this.logger.log(`✅ Finished checking pending payments`);
    } catch (error) {
      this.logger.error(`❌ Error in checkPendingPayments:`, error);
    }
  }

  /**
   * Отправка уведомления о заказе в Telegram
   */
  private async sendOrderTelegramNotification(orderId: string): Promise<void> {
    this.logger.log(`📱 Starting Telegram notification for order ${orderId}`);
    try {
      const order = await this.prisma.order.findUnique({
        where: { id: orderId },
        include: {
          items: {
            include: {
              product: {
                include: {
                  translations: { where: { locale: 'ru' } },
                },
              },
            },
          },
          deliveryAddress: true,
          pickupLocation: true,
          delivery: true,
        },
      });

      if (!order) {
        this.logger.error(`❌ Order ${orderId} not found for Telegram notification`);
        return;
      }
      
      this.logger.log(`✅ Found order ${order.orderNumber} with ${order.items.length} items`);

      // Извлекаем имя и телефон из notes
      const notesLines = order.notes?.split('\n') || [];
      const customerLine = notesLines.find((line) => line.startsWith('Покупатель:'));
      const commentLine = notesLines.find((line) => line.startsWith('Комментарий:'));
      
      let customerName = 'Не указано';
      let customerPhone = 'Не указан';
      
      if (customerLine) {
        const customerData = customerLine.replace('Покупатель:', '').trim();
        const parts = customerData.split('·').map((p) => p.trim());
        customerName = parts[0] || 'Не указано';
        customerPhone = parts[1] || 'Не указан';
      }

      const items = order.items.map((item) => ({
        name: item.product?.translations?.[0]?.name || `Товар ${item.productId}`,
        quantity: item.quantity,
        price: Number(item.subtotal),
      }));

      const deliveryAddress = order.deliveryAddress
        ? `${order.deliveryAddress.addressLine1}, ${order.deliveryAddress.city}${order.deliveryAddress.region ? `, ${order.deliveryAddress.region}` : ''}`
        : undefined;

      const pickupLocation = order.pickupLocation
        ? `${order.pickupLocation.name} (${order.pickupLocation.address}, ${order.pickupLocation.city})`
        : undefined;

      const comment = commentLine?.replace('Комментарий:', '').trim();

      await this.telegram.sendOrderNotification({
        orderNumber: order.orderNumber,
        customerName,
        customerPhone,
        fulfillmentType: order.fulfillmentType,
        deliveryAddress,
        pickupLocation,
        items,
        subtotal: Number(order.subtotal),
        deliveryFee: Number(order.deliveryFee),
        total: Number(order.total),
        paymentStatus: 'PAID',
        comment,
      });

      this.logger.log(`✅ Telegram notification sent successfully for order ${order.orderNumber}`);
    } catch (error) {
      this.logger.error(`❌ Failed to send Telegram notification for order ${orderId}:`, error);
      // Re-throw чтобы увидеть ошибку в логах
      throw error;
    }
  }
}
