import type { Data, Modal } from './FinancePage';

const dayBefore = (day: string, offset: number) => new Date(Date.parse(day + 'T12:00:00Z') - offset * 86400000).toISOString().slice(0, 10);
export function createFinancePreview(today: string): Data {
  const row = (id: string, offset: number, kind: string, amount: number, accountId: string, category: string, cost: number | null = null, units: number | null = null): Data['rows'][number] => ({
    id, day: dayBefore(today, offset), kind, amount, accountId, accountName: accountId === 'online' ? 'Онлайн-платежи' : 'Касса Дордой',
    category, cost, units, note: 'Пример', voided: false,
  });
  const rows = [
    row('a', 0, 'ONLINE_SALE', 12400, 'online', 'Онлайн-заказ', 7900, 24),
    row('b', 0, 'SALE', 18600, 'cash', 'Продажа магазина', 11200, 38),
    row('c', 0, 'EXPENSE', 1800, 'cash', 'Доставка'),
    row('d', 1, 'SALE', 22100, 'cash', 'Продажа магазина', 14200, 46),
    row('e', 2, 'EXPENSE', 6500, 'cash', 'Аренда'),
    row('f', 3, 'PURCHASE', 15000, 'cash', 'Оплата закупки'),
    row('g', 4, 'OPENING', 50000, 'cash', 'Начальный остаток'),
  ];
  const initial: Data = {
    today, range: { from: dayBefore(today, 29), to: today }, rows, daily: [],
    summary: { revenue: 0, expenses: 0, purchases: 0, otherIncome: 0, knownCost: 0, profit: 0, units: 0, unitsIncomplete: false, incomplete: false },
    accounts: [
      { id: 'online', name: 'Онлайн-платежи', kind: 'ONLINE', location: null, balance: 0 },
      { id: 'cash', name: 'Касса Дордой', kind: 'CASH', location: 'Дордой', warehouseId: 'demo-warehouse', balance: 0 },
    ],
    closings: [], missingCosts: [{ id: 'stock-demo', name: 'Тетрадь', sku: 'DEMO-01', warehouse: 'Дордой', quantity: 20 }],
    receipts: [{ id: 'receipt-demo', number: 'DEMO-001', supplier: 'Пример поставщика', total: 15000, paid: true }],
  };
  return previewPeriod(initial, initial.range.from, today);
}

export function previewPeriod(data: Data, from: string, to: string): Data {
  const rows = data.rows.filter((r) => r.day >= from && r.day <= to);
  const active = rows.filter((r) => !r.voided);
  const sum = (kinds: string[]) => active.filter((r) => kinds.includes(r.kind)).reduce((n, r) => n + r.amount, 0);
  const sales = active.filter((r) => ['SALE', 'ONLINE_SALE'].includes(r.kind));
  const incomplete = sales.some((r) => r.cost === null) || active.some((r) => r.kind === 'REFUND');
  const revenue = sum(['SALE', 'ONLINE_SALE']) - sum(['REFUND']);
  const knownCost = sales.reduce((n, r) => n + (r.cost ?? 0), 0);
  const expenses = sum(['EXPENSE']);
  const otherIncome = sum(['INCOME']);
  const daily = [...new Set(active.map((r) => r.day))].sort().map((day) => {
    const list = active.filter((r) => r.day === day);
    return { day, revenue: list.filter((r) => ['SALE', 'ONLINE_SALE'].includes(r.kind)).reduce((n, r) => n + r.amount, 0),
      expenses: list.filter((r) => r.kind === 'EXPENSE').reduce((n, r) => n + r.amount, 0),
      units: list.reduce((n, r) => n + (r.units ?? 0), 0) };
  });
  const accounts = data.accounts.map((a) => ({ ...a, balance: data.rows.filter((r) => !r.voided && r.day <= to && r.accountId === a.id)
    .reduce((n, r) => n + (['EXPENSE', 'PURCHASE', 'TRANSFER', 'REFUND'].includes(r.kind) ? -r.amount : r.amount), 0)
    + data.rows.filter((r) => !r.voided && r.day <= to && r.targetName === a.name && r.kind === 'TRANSFER').reduce((n, r) => n + r.amount, 0) }));
  return { ...data, range: { from, to }, rows, daily, accounts, summary: { revenue, expenses, purchases: sum(['PURCHASE']), otherIncome, knownCost,
    profit: incomplete ? null : revenue + otherIncome - knownCost - expenses, units: sales.reduce((n, r) => n + (r.units ?? 0), 0),
    unitsIncomplete: sales.some((r) => r.units === null), incomplete } };
}

export function updateFinancePreview(data: Data, modal: Modal, form: Record<string, string>): Data {
  const id = 'demo-' + Date.now();
  if (modal.type === 'account') return { ...data, accounts: [...data.accounts, { id, name: form.name ?? '', kind: form.kind ?? 'CASH', warehouseId: form.warehouseId || null, location: form.warehouseId === 'demo-warehouse' ? 'Дордой' : form.location || null, balance: 0 }] };
  if (modal.type === 'cost') return { ...data, missingCosts: data.missingCosts.filter((s) => s.id !== modal.stock.id) };
  if (modal.type === 'void') return { ...data, rows: data.rows.map((r) => r.id === modal.row.id ? { ...r, voided: true } : r) };
  if (modal.type === 'close') {
    const account = data.accounts.find((a) => a.id === form.accountId);
    return { ...data, closings: [{ id, day: form.day ?? '', expected: account?.balance ?? 0, counted: Number(form.counted), accountName: account?.name ?? '', note: form.note || null }, ...data.closings] };
  }
  const account = data.accounts.find((a) => a.id === form.accountId);
  const target = data.accounts.find((a) => a.id === form.targetId);
  const row: Data['rows'][number] = { id, day: form.day ?? '', kind: modal.kind, amount: Number(form.amount), cost: form.cost ? Number(form.cost) : null,
    units: form.units ? Number(form.units) : null, category: form.category ?? '', note: form.note || null, accountId: form.accountId ?? '',
    accountName: account?.name ?? '', targetName: target?.name, voided: false };
  return { ...data, rows: [row, ...data.rows], receipts: data.receipts.map((r) => r.id === (modal.receipt?.id ?? '') ? { ...r, paid: true } : r) };
}
