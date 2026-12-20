import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/services/prisma.service';

const dayKey = (date: Date) => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bishkek', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
};
const cents = (value: unknown) => Math.round(Number(value) * 100);
const money = (value: number) => value / 100;
function validDay(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) {
    throw new BadRequestException('Укажите корректную дату.');
  }
  return value;
}
function amount(value: unknown, allowZero = false): number {
  const number = Number(value);
  if (value === null || value === '' || !Number.isFinite(number) || number < 0 || (!allowZero && number === 0) ||
    number > 1000000000 || Math.abs(number * 100 - Math.round(number * 100)) > 0.00001) {
    throw new BadRequestException('Укажите корректную сумму в сомах, до двух знаков после запятой.');
  }
  return number;
}
function text(value: unknown, label: string, required = false): string {
  const result = typeof value === 'string' ? value.trim() : '';
  if ((required && !result) || result.length > 500) throw new BadRequestException(`Проверьте поле «${label}».`);
  return result;
}
function entryDelta(entry: { kind: string; amount: Prisma.Decimal; accountId: string; targetId: string | null }, accountId: string) {
  const value = cents(entry.amount);
  if (entry.kind === 'TRANSFER') return entry.accountId === accountId ? -value : entry.targetId === accountId ? value : 0;
  if (entry.accountId !== accountId) return 0;
  return ['EXPENSE', 'PURCHASE'].includes(entry.kind) ? -value : value;
}

@Injectable()
export class FinanceService {
  constructor(private readonly prisma: PrismaService) {}

  // Read-only view for installations that have not applied the finance migration.
  async legacyOverview(from?: string, to?: string) {
    const today = dayKey(new Date());
    const end = validDay(to || today);
    const start = validDay(from || dayKey(new Date(new Date(`${end}T12:00:00+06:00`).getTime() - 29 * 86400000)));
    if (start > end || (Date.parse(end) - Date.parse(start)) / 86400000 > 366) throw new BadRequestException('Выберите период до 367 дней.');
    const until = new Date(`${end}T23:59:59.999+06:00`);
    const payments = await this.prisma.payment.findMany({
      where: { currency: 'KGS', completedAt: { not: null, lte: until } }, orderBy: { completedAt: 'asc' },
      select: { id: true, orderId: true, amount: true, completedAt: true,
        order: { select: { orderNumber: true, items: { select: { quantity: true } } } },
        transactions: { where: { type: 'REFUND', status: 'COMPLETED', createdAt: { lte: until }, currency: 'KGS' },
          select: { id: true, amount: true, createdAt: true } } },
    });
    const rows: Array<{ id: string; day: string; kind: string; amount: number; cost: null; units: number | null; category: string; note: string; accountId: string; accountName: string; voided: boolean }> = [];
    const seen = new Set<string>();
    for (const payment of payments) {
      const duplicate = seen.has(payment.orderId);
      seen.add(payment.orderId);
      const day = dayKey(payment.completedAt!);
      if (day >= start) rows.push({ id: `payment:${payment.id}`, day, kind: duplicate ? 'ONLINE_EXTRA' : 'ONLINE_SALE',
        amount: Number(payment.amount), cost: null, units: payment.order.items.reduce((sum, item) => sum + item.quantity, 0),
        category: 'Онлайн-заказ', note: payment.order.orderNumber, accountId: 'online', accountName: 'Онлайн-платежи', voided: false });
      for (const refund of payment.transactions) {
        const refundDay = dayKey(refund.createdAt);
        if (refundDay >= start) rows.push({ id: `refund:${refund.id}`, day: refundDay, kind: 'REFUND', amount: Number(refund.amount),
          cost: null, units: null, category: 'Возврат оплаты', note: payment.order.orderNumber, accountId: 'online', accountName: 'Онлайн-платежи', voided: false });
      }
    }
    rows.sort((a, b) => b.day.localeCompare(a.day));
    const daily = new Map<string, { day: string; revenue: number; expenses: number; units: number }>();
    for (const row of rows) {
      const day = daily.get(row.day) ?? { day: row.day, revenue: 0, expenses: 0, units: 0 };
      if (row.kind === 'ONLINE_SALE') { day.revenue += cents(row.amount); day.units += row.units ?? 0; }
      if (row.kind === 'REFUND') day.revenue -= cents(row.amount);
      daily.set(row.day, day);
    }
    const days = [...daily.values()].sort((a, b) => a.day.localeCompare(b.day));
    return { limited: true, today, range: { from: start, to: end },
      summary: { revenue: money(days.reduce((sum, day) => sum + day.revenue, 0)), expenses: 0, purchases: 0, otherIncome: 0,
        knownCost: 0, profit: null, units: days.reduce((sum, day) => sum + day.units, 0), unitsIncomplete: false, incomplete: true },
      accounts: [], rows, closings: [], missingCosts: [], receipts: [],
      daily: days.map((day) => ({ ...day, revenue: money(day.revenue) })) };
  }

  // This view only reads existing order and payment columns. It remains available
  // before the finance migration is applied.
  async orderSnapshot(from?: string, to?: string, page?: string) {
    const end = to ? validDay(to) : undefined;
    const start = from ? validDay(from) : undefined;
    if ((start && !end) || (end && !start) || (start && end && (start > end || (Date.parse(end) - Date.parse(start)) / 86400000 > 366))) throw new BadRequestException('Выберите корректный период до 367 дней.');
    const pageNumber = Number(page || 1);
    if (!Number.isSafeInteger(pageNumber) || pageNumber < 1 || pageNumber > 100000) throw new BadRequestException('Некорректная страница.');
    const where: Prisma.OrderWhereInput = start && end ? { createdAt: { gte: new Date(`${start}T00:00:00+06:00`), lt: new Date(new Date(`${end}T00:00:00+06:00`).getTime() + 86400000) } } : {};
    const [count, groups, orders] = await Promise.all([
      this.prisma.order.count({ where }),
      this.prisma.order.groupBy({ by: ['status'], where, _count: { _all: true } }),
      this.prisma.order.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (pageNumber - 1) * 25, take: 25,
        select: { id: true, orderNumber: true, createdAt: true, status: true, total: true, currency: true,
          payments: { select: { status: true } } } }),
    ]);
    return { count, page: pageNumber, pages: Math.max(1, Math.ceil(count / 25)),
      statuses: groups.map((group) => ({ status: group.status, count: group._count._all })),
      orders: orders.map((order) => ({ ...order, total: Number(order.total), paymentStatuses: order.payments.map((payment) => payment.status), payments: undefined })) };
  }

  async saleStock(search?: string, warehouseId?: string) {
    const query = (search ?? '').trim().slice(0, 100);
    const [warehouses, stocks] = await Promise.all([
      this.prisma.warehouse.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
      warehouseId ? this.prisma.stock.findMany({
        where: { warehouseId, warehouse: { isActive: true }, quantity: { gt: 0 },
          ...(query ? { OR: [{ product: { sku: { contains: query, mode: 'insensitive' } } },
            { product: { translations: { some: { name: { contains: query, mode: 'insensitive' } } } } }] } : {}) },
        take: 50, include: { product: { select: { sku: true, translations: { where: { locale: 'ru' }, select: { name: true } } } } },
        orderBy: { productId: 'asc' },
      }) : Promise.resolve([]),
    ]);
    return { warehouses, stocks: stocks.filter((stock) => stock.quantity > stock.reserved).map((stock) => ({
      id: stock.id, sku: stock.product.sku, name: stock.product.translations[0]?.name ?? stock.product.sku,
      available: stock.quantity - stock.reserved, unitCost: stock.averageUnitCost === null ? null : Number(stock.averageUnitCost),
    })) };
  }

  async createAccount(body: any) {
    const name = text(body.name, 'Название', true);
    if (!['CASH', 'BANK'].includes(body.kind)) throw new BadRequestException('Выберите кассу или банковский счёт.');
    const warehouseId = body.warehouseId || null;
    const warehouse = warehouseId ? await this.prisma.warehouse.findUnique({ where: { id: warehouseId } }) : null;
    if (warehouseId && !warehouse?.isActive) throw new BadRequestException('Выберите действующий склад.');
    return this.prisma.financeAccount.create({ data: { name, kind: body.kind, warehouseId, location: warehouse?.name ?? (text(body.location, 'Торговая точка') || null) } });
  }

  async createEntry(body: any, userId: string, file?: Express.Multer.File) {
    const kind = body.kind as string;
    if (!['EXPENSE', 'INCOME', 'PURCHASE', 'SALE', 'OPENING', 'TRANSFER'].includes(kind)) throw new BadRequestException('Неизвестный вид операции.');
    const day = validDay(body.day);
    if (day > dayKey(new Date())) throw new BadRequestException('Нельзя записать будущую операцию.');
    let value = body.saleItems !== undefined ? 0 : amount(body.amount, kind === 'OPENING');
    let cost = kind === 'SALE' && body.cost != null && body.cost !== '' ? amount(body.cost, true) : null;
    let units = kind === 'SALE' && body.units != null && body.units !== '' ? Number(body.units) : null;
    let saleLines: Array<{ stockId: string; quantity: number; unitPrice: number }> = [];
    if (body.saleItems !== undefined) {
      if (kind !== 'SALE' || !Array.isArray(body.saleItems) || !body.saleItems.length || body.saleItems.length > 100) throw new BadRequestException('Проверьте товары продажи.');
      const seen = new Set<string>();
      saleLines = body.saleItems.map((line: any) => {
        const stockId = text(line.stockId, 'Остаток', true);
        const quantity = Number(line.quantity);
        if (seen.has(stockId) || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 10000000) throw new BadRequestException('Проверьте количество и повторяющиеся товары.');
        seen.add(stockId);
        return { stockId, quantity, unitPrice: amount(line.unitPrice) };
      });
      units = saleLines.reduce((n, line) => n + line.quantity, 0);
      value = saleLines.reduce((n, line) => n + cents(line.unitPrice) * line.quantity, 0) / 100;
    }
    if (units !== null && (!Number.isSafeInteger(units) || units < 1 || units > 10000000)) throw new BadRequestException('Укажите целое количество товаров.');
    const category = text(body.category, 'Категория', true);
    const note = text(body.note, 'Комментарий');
    const receiptUrl = text(body.receiptUrl, 'Ссылка на чек');
    if (receiptUrl && !/^https?:\/\//i.test(receiptUrl)) throw new BadRequestException('Укажите ссылку на чек с http или https.');
    if (file && (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.mimetype) || file.size > 3 * 1024 * 1024)) {
      throw new BadRequestException('Чек должен быть изображением или PDF до 3 МБ.');
    }
    return this.prisma.$transaction(async (tx) => {
      const account = await tx.financeAccount.findUnique({ where: { id: body.accountId } });
      const target = kind === 'TRANSFER' ? await tx.financeAccount.findUnique({ where: { id: body.targetId } }) : null;
      if (!account || (kind === 'TRANSFER' && (!target || target.id === account.id))) throw new BadRequestException('Выберите разные действующие счета.');
      if (kind !== 'TRANSFER' && account.kind === 'ONLINE') throw new BadRequestException('Онлайн-поступления учитываются автоматически.');
      const closed = await tx.financeClosing.findFirst({ where: { accountId: { in: [account.id, ...(target ? [target.id] : [])] }, day: { gte: day } } });
      if (closed) throw new BadRequestException('Этот период кассы уже закрыт.');
      if (kind === 'OPENING' && await tx.financeEntry.findFirst({ where: { accountId: account.id, kind: 'OPENING', voidedAt: null } })) {
        throw new BadRequestException('Начальный остаток для этого счёта уже указан.');
      }
      if (body.receiptId) {
        if (kind !== 'PURCHASE') throw new BadRequestException('Поступление связывается только с оплатой закупки.');
        const receipt = await tx.stockReceipt.findUnique({ where: { id: body.receiptId }, include: { items: true } });
        if (!receipt || receipt.status !== 'APPROVED') throw new BadRequestException('Поступление не подтверждено.');
        if (!receipt.items.length || receipt.items.some((item) => item.currency !== 'KGS' || item.purchasePrice === null)) throw new BadRequestException('Для связи укажите стоимость поступления в сомах. Иначе запишите оплату отдельно.');
        const receiptTotal = receipt.items.reduce((sum, item) => sum + cents(Number(item.purchasePrice) * item.receivedQuantity), 0);
        if (cents(value) !== receiptTotal) throw new BadRequestException('Оплата должна равняться полной стоимости поступления.');
        if (await tx.financeEntry.findFirst({ where: { receiptId: receipt.id, voidedAt: null } })) throw new BadRequestException('Оплата этого поступления уже записана.');
      }
      const storedLines: Array<{ stockId: string; productId: string; quantity: number; unitPrice: number; unitCost: number | null }> = [];
      for (const line of saleLines) {
        const stock = await tx.stock.findUnique({ where: { id: line.stockId }, include: { warehouse: true } });
        if (!stock?.warehouse.isActive || stock.warehouseId !== account.warehouseId || stock.quantity - stock.reserved < line.quantity) {
          throw new BadRequestException('Проверьте склад торговой точки и доступный остаток.');
        }
        const updated = await tx.stock.updateMany({ where: { id: stock.id, reserved: stock.reserved, quantity: { gte: stock.reserved + line.quantity } },
          data: { quantity: { decrement: line.quantity }, available: { decrement: line.quantity } } });
        if (!updated.count) throw new BadRequestException('Остаток изменился. Обновите список товаров.');
        storedLines.push({ ...line, productId: stock.productId, unitCost: stock.averageUnitCost === null ? null : Number(stock.averageUnitCost) });
        await tx.stockMovement.create({ data: { stockId: stock.id, warehouseId: stock.warehouseId, type: 'SALE', quantity: line.quantity, notes: 'Продажа торговой точки', createdBy: userId } });
      }
      if (storedLines.length) cost = storedLines.every((line) => line.unitCost !== null)
        ? storedLines.reduce((n, line) => n + cents((line.unitCost ?? 0) * line.quantity), 0) / 100 : null;
      return tx.financeEntry.create({ data: { accountId: account.id, targetId: target?.id, receiptId: body.receiptId || null, kind, amount: value, cost, units, category, note, receiptUrl: receiptUrl || null, day, createdBy: userId,
        ...(storedLines.length ? { saleItems: { create: storedLines } } : {}),
        ...(file ? { attachment: { create: { name: file.originalname.slice(0, 200), mime: file.mimetype, data: file.buffer } } } : {}) } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async getReceipt(entryId: string) {
    const file = await this.prisma.financeAttachment.findUnique({ where: { entryId } });
    if (!file) throw new NotFoundException('Чек не найден.');
    return { name: file.name, mime: file.mime, data: file.data.toString('base64') };
  }

  async voidEntry(id: string, reason: unknown, userId: string) {
    const note = text(reason, 'Причина', true);
    return this.prisma.$transaction(async (tx) => {
      const entry = await tx.financeEntry.findUnique({ where: { id }, include: { saleItems: true } });
      if (!entry || entry.voidedAt) throw new NotFoundException('Активная операция не найдена.');
      const closed = await tx.financeClosing.findFirst({ where: { accountId: { in: [entry.accountId, ...(entry.targetId ? [entry.targetId] : [])] }, day: { gte: entry.day } } });
      if (closed) throw new BadRequestException('Операция относится к закрытому периоду.');
      for (const item of entry.saleItems) {
        const stock = await tx.stock.findUnique({ where: { id: item.stockId } });
        if (!stock) throw new BadRequestException('Исходный остаток не найден.');
        const unitCost = stock.quantity === 0 ? item.unitCost === null ? null : Number(item.unitCost)
          : stock.averageUnitCost === null || item.unitCost === null ? null
          : Math.round((Number(stock.averageUnitCost) * stock.quantity + Number(item.unitCost) * item.quantity) / (stock.quantity + item.quantity) * 10000) / 10000;
        await tx.stock.update({ where: { id: stock.id }, data: { quantity: { increment: item.quantity }, available: { increment: item.quantity }, averageUnitCost: unitCost } });
        await tx.stockMovement.create({ data: { stockId: stock.id, warehouseId: stock.warehouseId, type: 'ADJUSTMENT', quantity: item.quantity, reference: id, notes: 'Отмена продажи торговой точки', createdBy: userId } });
      }
      return tx.financeEntry.update({ where: { id }, data: { voidedAt: new Date(), voidedBy: userId, voidReason: note } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async close(body: any, userId: string) {
    const day = validDay(body.day);
    if (day > dayKey(new Date())) throw new BadRequestException('Нельзя закрыть будущий день.');
    const counted = amount(body.counted, true);
    return this.prisma.$transaction(async (tx) => {
      const account = await tx.financeAccount.findUnique({ where: { id: body.accountId } });
      if (!account || account.kind === 'ONLINE') throw new BadRequestException('Выберите кассу или банковский счёт.');
      const previous = await tx.financeClosing.findFirst({ where: { accountId: account.id, day: { gte: day } } });
      if (previous) throw new BadRequestException('Этот день или более поздний день уже закрыт.');
      const entries = await tx.financeEntry.findMany({ where: { voidedAt: null, day: { lte: day }, OR: [{ accountId: account.id }, { targetId: account.id }] } });
      const expected = money(entries.reduce((sum, entry) => sum + entryDelta(entry, account.id), 0));
      return tx.financeClosing.create({ data: { accountId: account.id, day, counted, expected, note: text(body.note, 'Комментарий') || null, createdBy: userId } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async setCost(body: any, userId: string) {
    const unitCost = Number(body.unitCost);
    if (body.unitCost == null || body.unitCost === '' || !Number.isFinite(unitCost) || unitCost < 0 || unitCost > 1000000000 || Math.abs(unitCost * 10000 - Math.round(unitCost * 10000)) > 0.0001) {
      throw new BadRequestException('Укажите закупочную цену в сомах, до четырёх знаков после запятой.');
    }
    const note = text(body.note, 'Основание', true);
    return this.prisma.$transaction(async (tx) => {
      const stock = await tx.stock.findUnique({ where: { id: body.stockId } });
      if (!stock || stock.averageUnitCost !== null || stock.quantity <= 0) throw new BadRequestException('Себестоимость уже задана или остаток отсутствует.');
      const updated = await tx.stock.updateMany({ where: { id: stock.id, averageUnitCost: null }, data: { averageUnitCost: unitCost } });
      if (!updated.count) throw new BadRequestException('Себестоимость уже задана.');
      return tx.financeCostBasis.create({ data: { stockId: stock.id, unitCost, quantity: stock.quantity, note, createdBy: userId } });
    });
  }

  async overview(from?: string, to?: string) {
    const today = dayKey(new Date());
    const end = validDay(to || today);
    const defaultStart = new Date(new Date(`${end}T12:00:00+06:00`).getTime() - 29 * 86400000);
    const start = validDay(from || dayKey(defaultStart));
    if (start > end || (Date.parse(end) - Date.parse(start)) / 86400000 > 366) throw new BadRequestException('Выберите период до 367 дней.');
    const until = new Date(`${end}T23:59:59.999+06:00`);
    const [accounts, entries, payments, closings, missingCosts, receipts, paidReceipts] = await Promise.all([
      this.prisma.financeAccount.findMany({ orderBy: { createdAt: 'asc' } }),
      this.prisma.financeEntry.findMany({ where: { day: { lte: end } }, orderBy: [{ day: 'desc' }, { createdAt: 'desc' }], include: { attachment: { select: { id: true } } } }),
      this.prisma.payment.findMany({ where: { currency: 'KGS', completedAt: { not: null, lte: until } }, orderBy: { completedAt: 'asc' }, include: {
        order: { select: { id: true, orderNumber: true, status: true, items: { select: { quantity: true, unitCost: true } } } },
        transactions: { where: { type: 'REFUND', status: 'COMPLETED', createdAt: { lte: until }, currency: 'KGS' } },
      } }),
      this.prisma.financeClosing.findMany({ where: { day: { lte: end } }, orderBy: { day: 'desc' } }),
      this.prisma.stock.findMany({ where: { averageUnitCost: null, quantity: { gt: 0 } }, include: { warehouse: { select: { name: true } }, product: { select: { sku: true, translations: { where: { locale: 'ru' }, select: { name: true } } } } }, take: 200 }),
      this.prisma.stockReceipt.findMany({ where: { status: 'APPROVED' }, orderBy: { approvedAt: 'desc' }, take: 100, include: { items: true } }),
      this.prisma.financeEntry.findMany({ where: { receiptId: { not: null }, voidedAt: null }, select: { receiptId: true } }),
    ]);
    const accountNames = new Map(accounts.map((account) => [account.id, account.name]));
    const balances = new Map(accounts.map((account) => [account.id, 0]));
    const rows: Array<{ id: string; day: string; kind: string; amount: number; cost: number | null; units: number | null; category: string; note: string | null; accountId: string; accountName: string; targetName?: string; voided: boolean; receiptUrl?: string | null; receiptId?: string | null; hasAttachment?: boolean }> = [];
    for (const entry of entries) {
      if (!entry.voidedAt) for (const account of accounts) balances.set(account.id, (balances.get(account.id) ?? 0) + entryDelta(entry, account.id));
      if (entry.day >= start) rows.push({ id: entry.id, day: entry.day, kind: entry.kind, amount: Number(entry.amount), cost: entry.cost === null ? null : Number(entry.cost), units: entry.units, category: entry.category, note: entry.note, accountId: entry.accountId, accountName: accountNames.get(entry.accountId) ?? '', targetName: entry.targetId ? accountNames.get(entry.targetId) : undefined, voided: !!entry.voidedAt, receiptUrl: entry.receiptUrl, receiptId: entry.receiptId, hasAttachment: !!entry.attachment });
    }
    const seenOrders = new Set<string>();
    let incomplete = false;
    for (const payment of payments) {
      const day = dayKey(payment.completedAt!);
      const duplicate = seenOrders.has(payment.orderId);
      seenOrders.add(payment.orderId);
      balances.set('online', (balances.get('online') ?? 0) + cents(payment.amount));
      if (day >= start) {
        const known = payment.order.items.every((item) => item.unitCost !== null);
        const cost = known ? money(payment.order.items.reduce((sum, item) => sum + cents(Number(item.unitCost) * item.quantity), 0)) : null;
        rows.push({ id: `payment:${payment.id}`, day, kind: duplicate ? 'ONLINE_EXTRA' : 'ONLINE_SALE', amount: Number(payment.amount), cost, units: payment.order.items.reduce((sum, item) => sum + item.quantity, 0), category: 'Онлайн-заказ', note: payment.order.orderNumber, accountId: 'online', accountName: 'Онлайн-платежи', voided: false });
        if (!duplicate && (!known || ['CANCELLED', 'REFUNDED'].includes(payment.order.status))) incomplete = true;
      }
      for (const refund of payment.transactions) {
        const refundDay = dayKey(refund.createdAt);
        balances.set('online', (balances.get('online') ?? 0) - cents(refund.amount));
        if (refundDay >= start) {
          incomplete = true;
          rows.push({ id: `refund:${refund.id}`, day: refundDay, kind: 'REFUND', amount: Number(refund.amount), cost: null, units: null, category: 'Возврат оплаты', note: payment.order.orderNumber, accountId: 'online', accountName: 'Онлайн-платежи', voided: false });
        }
      }
    }
    rows.sort((a, b) => b.day.localeCompare(a.day));
    const active = rows.filter((row) => !row.voided);
    const sum = (kinds: string[]) => money(active.filter((row) => kinds.includes(row.kind)).reduce((total, row) => total + cents(row.amount), 0));
    const sales = active.filter((row) => ['SALE', 'ONLINE_SALE'].includes(row.kind));
    const knownCost = money(sales.reduce((sum, row) => sum + (row.cost === null ? 0 : cents(row.cost)), 0));
    incomplete ||= sales.some((row) => row.cost === null);
    const revenue = money(cents(sum(['SALE', 'ONLINE_SALE'])) - cents(sum(['REFUND'])));
    const expenses = sum(['EXPENSE']);
    const otherIncome = sum(['INCOME']);
    const daily = new Map<string, { day: string; revenue: number; expenses: number; units: number }>();
    for (const row of active) {
      const day = daily.get(row.day) ?? { day: row.day, revenue: 0, expenses: 0, units: 0 };
      if (['SALE', 'ONLINE_SALE'].includes(row.kind)) { day.revenue += cents(row.amount); day.units += row.units ?? 0; }
      if (row.kind === 'REFUND') day.revenue -= cents(row.amount);
      if (row.kind === 'EXPENSE') day.expenses += cents(row.amount);
      daily.set(row.day, day);
    }
    return {
      range: { from: start, to: end }, today,
      summary: { revenue, expenses, purchases: sum(['PURCHASE']), otherIncome, knownCost, profit: incomplete ? null : money(cents(revenue) + cents(otherIncome) - cents(knownCost) - cents(expenses)), units: sales.reduce((sum, row) => sum + (row.units ?? 0), 0), unitsIncomplete: sales.some((row) => row.units === null), incomplete },
      accounts: accounts.map((account) => ({ ...account, balance: money(balances.get(account.id) ?? 0) })),
      rows, daily: [...daily.values()].sort((a, b) => a.day.localeCompare(b.day)).map((day) => ({ ...day, revenue: money(day.revenue), expenses: money(day.expenses) })),
      closings: closings.map((closing) => ({ ...closing, accountName: accountNames.get(closing.accountId) })),
      missingCosts: missingCosts.map((stock) => ({ id: stock.id, quantity: stock.quantity, warehouse: stock.warehouse.name, sku: stock.product.sku, name: stock.product.translations[0]?.name ?? stock.product.sku })),
      receipts: receipts.map((receipt) => {
        const total = receipt.items.every((item) => item.currency === 'KGS' && item.purchasePrice !== null)
          ? money(receipt.items.reduce((sum, item) => sum + cents(Number(item.purchasePrice) * item.receivedQuantity), 0)) : null;
        return { id: receipt.id, number: receipt.receiptNumber, supplier: receipt.supplierName, total, paid: paidReceipts.some((entry) => entry.receiptId === receipt.id) };
      }),
    };
  }
}
