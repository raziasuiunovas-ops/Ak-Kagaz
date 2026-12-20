import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeftRight, Banknote, BarChart3, CalendarDays, Download, Plus, ReceiptText, Wallet, X } from 'lucide-react';
import { apiClient } from '@/services/api';
import { useCurrentUser } from '@/hooks';
import { createFinancePreview, previewPeriod, updateFinancePreview } from './financePreview';
import { OrderSnapshot } from './OrderSnapshot';
import styles from './FinancePage.module.css';

type Account = { id: string; name: string; kind: string; location: string | null; warehouseId?: string | null; balance: number };
type SaleStock = { id: string; name: string; sku: string; available: number; unitCost: number | null };
type SaleLine = { stockId: string; quantity: string; unitPrice: string; name: string; available: number };
type StockOptions = { warehouses: Array<{ id: string; name: string }>; stocks: SaleStock[] };
type Row = { id: string; day: string; kind: string; amount: number; cost: number | null; units: number | null; category: string; note: string | null; accountId: string; accountName: string; targetName?: string; voided: boolean; receiptUrl?: string | null; hasAttachment?: boolean };
type Closing = { id: string; day: string; expected: string | number; counted: string | number; accountName: string; note: string | null };
export type Data = {
  limited?: boolean;
  today: string; range: { from: string; to: string };
  summary: { revenue: number; expenses: number; purchases: number; otherIncome: number; knownCost: number; profit: number | null; units: number; unitsIncomplete: boolean; incomplete: boolean };
  accounts: Account[]; rows: Row[]; closings: Closing[];
  daily: Array<{ day: string; revenue: number; expenses: number; units: number }>;
  missingCosts: Array<{ id: string; name: string; sku: string; warehouse: string; quantity: number }>;
  receipts: Array<{ id: string; number: string; supplier: string | null; total: number | null; paid: boolean }>;
};
type Tab = 'overview' | 'cash' | 'sales' | 'expenses' | 'purchases' | 'costs' | 'reports';
export type Modal = { type: 'entry'; kind: string; receipt?: Data['receipts'][number] } | { type: 'account' } | { type: 'close'; accountId: string } | { type: 'cost'; stock: Data['missingCosts'][number] } | { type: 'void'; row: Row };
const tabs: Array<[Tab, string]> = [
  ['overview', 'Обзор'], ['cash', 'Касса'], ['sales', 'Продажи'], ['expenses', 'Расходы'],
  ['purchases', 'Закупки'], ['costs', 'Себестоимость'], ['reports', 'Отчёты'],
];
const labels: Record<string, string> = {
  SALE: 'Продажа магазина', ONLINE_SALE: 'Онлайн-продажа', ONLINE_EXTRA: 'Повторная оплата',
  EXPENSE: 'Расход', INCOME: 'Прочий доход', PURCHASE: 'Оплата закупки', OPENING: 'Начальный остаток',
  TRANSFER: 'Перевод', REFUND: 'Возврат оплаты',
};
const money = (value: number | string) => new Intl.NumberFormat('ru-KG', { maximumFractionDigits: 2 }).format(Number(value)) + ' сом';
function todayKey() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bishkek', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const part = (type: string) => parts.find((p) => p.type === type)?.value;
  return part('year') + '-' + part('month') + '-' + part('day');
}
function earlier(day: string, days: number) {
  return new Date(Date.parse(day + 'T12:00:00Z') - days * 86400000).toISOString().slice(0, 10);
}
function download(rows: Row[], from: string, to: string) {
  const quote = (value: unknown) => '"' + String(value ?? '').replace(/"/g, '""') + '"';
  const table = [['Дата', 'Операция', 'Сумма, сом', 'Себестоимость', 'Количество', 'Счёт', 'Категория', 'Комментарий', 'Статус'],
    ...rows.map((r) => [r.day, labels[r.kind] ?? r.kind, r.amount, r.cost, r.units, r.accountName, r.category, r.note, r.voided ? 'Отменено' : 'Учтено'])];
  const blob = new Blob(['\uFEFF' + table.map((row) => row.map(quote).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = 'finance-' + from + '-' + to + '.csv'; link.click();
  URL.revokeObjectURL(url);
}
function downloadWorkbook(data: Data) {
  const escape = (value: unknown) => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const sheet = (name: string, rows: unknown[][]) => '<Worksheet ss:Name="' + escape(name) + '"><Table>' +
    rows.map((row) => '<Row>' + row.map((cell) => '<Cell><Data ss:Type="' + (typeof cell === 'number' ? 'Number' : 'String') + '">' + escape(cell) + '</Data></Cell>').join('') + '</Row>').join('') + '</Table></Worksheet>';
  const workbook = '<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>' +
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">' +
    sheet('Обзор', [['Период', data.range.from, data.range.to], ['Выручка', data.summary.revenue], ['Расходы', data.summary.expenses],
      ['Известная себестоимость', data.summary.knownCost], ['Прибыль до налогов', data.summary.profit ?? 'Не рассчитана'], ['Закупки', data.summary.purchases], ['Прочие доходы', data.summary.otherIncome]]) +
    sheet('По дням', [['Дата', 'Выручка', 'Расходы', 'Единиц'], ...data.daily.map((d) => [d.day, d.revenue, d.expenses, d.units])]) +
    sheet('Журнал', [['Дата', 'Операция', 'Сумма', 'Себестоимость', 'Количество', 'Счёт', 'Категория', 'Комментарий', 'Статус'],
      ...data.rows.map((r) => [r.day, labels[r.kind] ?? r.kind, r.amount, r.cost, r.units, r.accountName, r.category, r.note, r.voided ? 'Отменено' : 'Учтено'])]) + '</Workbook>';
  const url = URL.createObjectURL(new Blob([workbook], { type: 'application/vnd.ms-excel;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url; link.download = 'finance-' + data.range.from + '-' + data.range.to + '.xml'; link.click();
  URL.revokeObjectURL(url);
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className={styles.field}><span>{label}</span>{children}</label>;
}
function Empty({ children }: { children: ReactNode }) { return <div className={styles.empty}>{children}</div>; }

export function FinancePage({ preview = false }: { preview?: boolean }) {
  const currentUser = useCurrentUser();
  const roles = currentUser.data?.userRoles?.map((r: { role: { name: string } }) => r.role.name) ?? [];
  const roleReadOnly = !preview && roles.includes('ACCOUNTANT') && !roles.some((r: string) => ['SUPER_ADMIN', 'ADMIN'].includes(r));
  const today = todayKey();
  const [previewData, setPreviewData] = useState(() => preview ? createFinancePreview(today) : null);
  const [from, setFrom] = useState(earlier(today, 29));
  const [to, setTo] = useState(today);
  const [tab, setTab] = useState<Tab>('overview');
  const [modal, setModal] = useState<Modal | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [saleMode, setSaleMode] = useState<'items' | 'total'>('items');
  const [saleLines, setSaleLines] = useState<SaleLine[]>([]);
  const [stockSearch, setStockSearch] = useState('');
  const [selectedStock, setSelectedStock] = useState('');
  const cache = useQueryClient();
  const query = useQuery({
    queryKey: ['admin', 'finance', from, to],
    queryFn: () => apiClient.get<Data>('/finance/overview', { params: { from, to } }),
    enabled: !preview && !!from && !!to && from <= to,
  });
  const data = useMemo(() => preview && previewData ? previewPeriod(previewData, from, to) : query.data, [preview, previewData, from, to, query.data]);
  const readOnly = roleReadOnly || !!data?.limited;
  const selectedAccount = data?.accounts.find((a) => a.id === form.accountId);
  const stockOptions = useQuery({
    queryKey: ['admin', 'finance', 'sale-stock', stockSearch, selectedAccount?.warehouseId],
    queryFn: () => apiClient.get<StockOptions>('/finance/sale-stock', { params: { search: stockSearch, ...(selectedAccount?.warehouseId ? { warehouseId: selectedAccount.warehouseId } : {}) } }),
    enabled: !preview && (modal?.type === 'account' || (modal?.type === 'entry' && modal.kind === 'SALE' && saleMode === 'items')),
  });
  const options: StockOptions = preview ? { warehouses: [{ id: 'demo-warehouse', name: 'Дордой' }], stocks: [
    { id: 'demo-stock', name: 'Тетрадь', sku: 'DEMO-01', available: 20, unitCost: 30 },
    { id: 'demo-stock-2', name: 'Ручка', sku: 'DEMO-02', available: 40, unitCost: 15 },
  ] } : stockOptions.data ?? { warehouses: [], stocks: [] };
  const mutation = useMutation({
    mutationFn: async () => {
      if (!modal) return;
      if (preview) {
        const previewForm = modal.type === 'entry' && modal.kind === 'SALE' && saleMode === 'items'
          ? { ...form, amount: String(saleLines.reduce((n, l) => n + Number(l.quantity) * Number(l.unitPrice), 0)),
            units: String(saleLines.reduce((n, l) => n + Number(l.quantity), 0)),
            cost: String(saleLines.reduce((n, l) => n + Number(l.quantity) * (options.stocks.find((s) => s.id === l.stockId)?.unitCost ?? 0), 0)) } : form;
        setPreviewData((previous) => previous ? updateFinancePreview(previous, modal, previewForm) : previous);
        return;
      }
      if (modal.type === 'account') return apiClient.post('/finance/accounts', form);
      if (modal.type === 'close') return apiClient.post('/finance/closings', form);
      if (modal.type === 'cost') return apiClient.post('/finance/cost-basis', { ...form, stockId: modal.stock.id });
      if (modal.type === 'void') return apiClient.post('/finance/entries/' + modal.row.id + '/void', { reason: form.reason });
      const payload = { ...form, kind: modal.kind, receiptId: modal.receipt?.id,
        ...(modal.kind === 'SALE' && saleMode === 'items' ? { saleItems: saleLines.map(({ stockId, quantity, unitPrice }) => ({ stockId, quantity: Number(quantity), unitPrice: Number(unitPrice) })) } : {}) };
      if (file) {
        const body = new FormData();
        Object.entries(payload).forEach(([key, value]) => { if (value != null) body.append(key, typeof value === 'string' ? value : JSON.stringify(value)); });
        body.append('receipt', file);
        return apiClient.request('/finance/entries', { method: 'POST', body });
      }
      return apiClient.post('/finance/entries', payload);
    },
    onSuccess: () => {
      setModal(null); setFormError(''); setMessage('Операция сохранена.');
      void cache.invalidateQueries({ queryKey: ['admin', 'finance'] });
    },
    onError: (error: any) => setFormError(error?.message || 'Не удалось сохранить. Проверьте введённые данные.'),
  });
  function open(next: Modal) {
    setFormError(''); setMessage(''); setFile(null); setSaleMode('items'); setSaleLines([]); setStockSearch(''); setSelectedStock('');
    const accountId = next.type === 'close' ? next.accountId : data?.accounts.find((a) => a.kind === 'CASH')?.id ?? data?.accounts.find((a) => a.kind === 'BANK')?.id ?? '';
    setForm({ day: today, accountId, kind: 'CASH', category: next.type === 'entry' ? labels[next.kind] ?? '' : '',
      amount: next.type === 'entry' && next.receipt?.total != null ? String(next.receipt.total) : '' });
    setModal(next);
  }
  const change = (key: string, value: string) => setForm((old) => ({ ...old, [key]: value }));
  const input = (key: string, type = 'text', required = false, extra: Record<string, unknown> = {}) =>
    <input type={type} value={form[key] ?? ''} required={required} onChange={(event) => change(key, event.target.value)} {...extra} />;
  const accountSelect = (key: string, includeOnline = false) => <select required value={form[key] ?? ''} onChange={(event) => {
    change(key, event.target.value);
    if (key === 'accountId') { setSaleLines([]); setSelectedStock(''); setStockSearch(''); }
  }}>
    <option value="">Выберите счёт</option>
    {data?.accounts.filter((a) => includeOnline || a.kind !== 'ONLINE').map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
  </select>;
  const visibleRows = useMemo(() => (data?.rows ?? []).filter((r) =>
    tab === 'sales' ? ['SALE', 'ONLINE_SALE', 'ONLINE_EXTRA', 'REFUND'].includes(r.kind)
      : tab === 'expenses' ? r.kind === 'EXPENSE'
      : tab === 'purchases' ? r.kind === 'PURCHASE'
      : tab === 'cash' ? !r.voided : true), [data, tab]);
  const preset = (days: number) => { setTo(today); setFrom(earlier(today, days - 1)); };
  const submit = (event: FormEvent) => { event.preventDefault(); setFormError(''); mutation.mutate(); };
  async function openReceipt(id: string) {
    try {
      const receipt = await apiClient.get<{ name: string; mime: string; data: string }>('/finance/entries/' + id + '/receipt');
      const bytes = Uint8Array.from(atob(receipt.data), (char) => char.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: receipt.mime }));
      const link = document.createElement('a'); link.href = url; link.download = receipt.name; link.click();
      URL.revokeObjectURL(url);
    } catch { setMessage('Не удалось загрузить чек.'); }
  }
  const entryButton = (kind: string, label: string) => <button className={styles.primary} onClick={() => open({ type: 'entry', kind })}><Plus size={16} />{label}</button>;
  const modalTitle = modal?.type === 'account' ? 'Новый счёт' : modal?.type === 'close' ? 'Закрыть день'
    : modal?.type === 'cost' ? 'Начальная себестоимость' : modal?.type === 'void' ? 'Отменить операцию'
    : modal?.type === 'entry' ? labels[modal.kind] : '';

  return <main className={styles.page}>
    <header className={styles.header}>
      <div><div className={styles.eyebrow}><Wallet size={15} /> KANS OPTOM</div><h1>Финансы</h1>
        <p>Касса, продажи и расходы магазина в одном журнале.</p></div>
      {!readOnly && entryButton('EXPENSE', 'Добавить расход')}
    </header>
    {preview && <p className={styles.notice}>Демонстрация. Все суммы вымышлены, изменения сохраняются только до обновления страницы.</p>}
    <div className={styles.period}>
      <CalendarDays size={18} />
      <div className={styles.presets}>{[[1, 'Сегодня'], [7, '7 дней'], [30, '30 дней'], [365, 'Год']].map(([days, label]) =>
        <button key={days} className={from === earlier(today, Number(days) - 1) && to === today ? styles.selected : ''} onClick={() => preset(Number(days))}>{label}</button>)}</div>
      <button className={from === today.slice(0, 7) + '-01' && to === today ? styles.selected : ''} onClick={() => { setFrom(today.slice(0, 7) + '-01'); setTo(today); }}>Этот месяц</button>
      <label>С <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></label>
      <label>По <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></label>
    </div>
    <nav className={styles.tabs} aria-label="Разделы финансов">{tabs.filter(([key]) => data?.limited ? ['overview', 'sales'].includes(key) : !readOnly || ['overview', 'sales', 'expenses', 'purchases', 'reports'].includes(key)).map(([key, label]) =>
      <button key={key} className={tab === key ? styles.activeTab : ''} onClick={() => { setTab(key); setMessage(''); }}>{label}</button>)}</nav>
    {message && <p className={styles.notice} role="status">{message}</p>}
    {query.isLoading && <Empty>Загружаем финансовые данные…</Empty>}
    {query.error && <div className={styles.warning} role="alert">
      {query.error.message.includes('Финансовые таблицы') ? query.error.message : 'Финансовый журнал недоступен. Существующие заказы можно посмотреть ниже.'}
      {' '}<button onClick={() => void query.refetch()}>Повторить</button>
    </div>}
    {data && <>
      {data.limited && <p className={styles.warning}>Доступен просмотр существующих онлайн-оплат и заказов. Кассы, расходы и себестоимость пока недоступны до подключения финансового журнала к базе.</p>}
      {tab === 'overview' && <>
        <div className={styles.cards}>
          {[
            [BarChart3, data.limited ? 'Онлайн-оплаты' : 'Выручка', money(data.summary.revenue), data.limited ? 'Оплаты за вычетом возвратов' : 'Продажи за период'],
            [ReceiptText, 'Расходы', data.limited ? 'Нет данных' : money(data.summary.expenses), 'Без закупок'],
            [Banknote, 'Себестоимость', data.limited ? 'Нет данных' : money(data.summary.knownCost), data.summary.incomplete ? 'Данные могут быть неполными' : 'Проданные товары'],
            [Wallet, 'Прибыль до налогов', data.summary.profit === null ? 'Не рассчитана' : money(data.summary.profit), 'С учётом расходов'],
          ].map(([Icon, label, value, hint]) => {
            const CardIcon = Icon as typeof Wallet;
            return <article className={styles.card} key={String(label)}><span className={styles.cardIcon}><CardIcon size={20} /></span><span>{label as string}</span><strong>{value as string}</strong><small>{hint as string}</small></article>;
          })}
        </div>
        {data.summary.incomplete && !data.limited && <p className={styles.warning}>Прибыль пока неполная. Проверьте себестоимость и возвраты в журнале. Для возвратов требуется сверка товара и затрат.</p>}
        <section className={styles.panel}><h2>Продажи за период</h2><p>{data.summary.unitsIncomplete ? 'Количество по части продаж не указано. ' : ''}Учтено единиц {data.summary.units}. {!data.limited && `Прочие доходы ${money(data.summary.otherIncome)}.`}</p>
          {data.daily.some((d) => d.revenue > 0) && <div className={styles.chart} aria-label="Выручка по дням">
            {data.daily.map((d) => <div className={styles.chartColumn} key={d.day} title={d.day + ' · ' + money(d.revenue)}>
              <span style={{ height: Math.max(2, Math.max(0, d.revenue) / Math.max(1, ...data.daily.map((v) => v.revenue)) * 100) + '%' }} />
              <small>{d.day.slice(5)}</small>
            </div>)}
          </div>}
          <div className={styles.actions}><button onClick={() => setTab('sales')}>Журнал продаж</button>{!readOnly && <button onClick={() => setTab('cash')}>Счета и кассы</button>}{!data.limited && <button onClick={() => setTab('reports')}>Отчёты</button>}</div>
        </section>
      </>}
      {tab === 'cash' && <section className={styles.panel}>
        <div className={styles.sectionHead}><div><h2>Счета и кассы</h2><p>Остатки на конец выбранного периода. Онлайн-платежи учитываются отдельно до перевода на счёт.</p></div>
          <button className={styles.primary} onClick={() => open({ type: 'account' })}><Plus size={16} />Новый счёт</button></div>
        <div className={styles.accountGrid}>{data.accounts.map((a) => <article className={styles.account} key={a.id}>
          <small>{a.kind === 'ONLINE' ? 'Онлайн' : a.kind === 'CASH' ? 'Наличные' : 'Банк'}{a.location ? ' · ' + a.location : ''}</small>
          <h3>{a.name}</h3><strong>{money(a.balance)}</strong>
          {a.kind !== 'ONLINE' && <button onClick={() => open({ type: 'close', accountId: a.id })}>Закрыть день</button>}
        </article>)}</div>
        <div className={styles.actions}>{entryButton('OPENING', 'Начальный остаток')}{entryButton('INCOME', 'Прочий доход')}<button onClick={() => open({ type: 'entry', kind: 'TRANSFER' })}><ArrowLeftRight size={16} />Перевод</button></div>
        {!!data.closings.length && <><h3>Закрытия дня</h3><div className={styles.tableWrap}><table><thead><tr><th>Дата</th><th>Счёт</th><th>По учёту</th><th>По факту</th><th>Разница</th></tr></thead>
          <tbody>{data.closings.map((c) => <tr key={c.id}><td>{c.day}</td><td>{c.accountName}</td><td>{money(c.expected)}</td><td>{money(c.counted)}</td><td>{money(Number(c.counted) - Number(c.expected))}</td></tr>)}</tbody></table></div></>}
      </section>}
      {tab === 'sales' && <section className={styles.panel}><div className={styles.sectionHead}><div><h2>Продажи</h2><p>Оплаченные онлайн-заказы и ручные записи торговых точек.</p></div>{!readOnly && entryButton('SALE', 'Записать продажу')}</div>
        <p className={styles.hint}>При продаже по товарам остатки выбранного склада уменьшаются. Дневной итог можно записать без изменения остатков.</p></section>}
      {tab === 'expenses' && <section className={styles.panel}><div className={styles.sectionHead}><div><h2>Расходы</h2><p>Аренда, доставка, зарплата и другие расходы.</p></div>{!readOnly && entryButton('EXPENSE', 'Добавить расход')}</div></section>}
      {tab === 'purchases' && <section className={styles.panel}><div className={styles.sectionHead}><div><h2>Закупки</h2><p>Приёмка товара и оплата поставщику учитываются отдельно.</p></div>{!readOnly && entryButton('PURCHASE', 'Записать оплату')}</div>
        {data.receipts.length ? <div className={styles.tableWrap}><table><thead><tr><th>Поступление</th><th>Поставщик</th><th>Стоимость</th><th>Оплата</th></tr></thead>
          <tbody>{data.receipts.map((r) => <tr key={r.id}><td>{r.number}</td><td>{r.supplier ?? '—'}</td><td>{r.total === null ? 'Уточнить в сомах' : money(r.total)}</td>
            <td>{r.paid ? 'Записана' : r.total === null ? 'Уточните стоимость в сомах' : readOnly ? 'Не записана' : <button onClick={() => open({ type: 'entry', kind: 'PURCHASE', receipt: r })}>Записать оплату</button>}</td></tr>)}</tbody></table></div> : <Empty>Подтверждённых поступлений пока нет.</Empty>}
      </section>}
      {tab === 'costs' && <section className={styles.panel}><h2>Начальная себестоимость</h2><p>Укажите закупочную цену в сомах для существующих остатков. Она применяется к новым заказам. Старые заказы сохраняют прежние данные.</p>
        {data.missingCosts.length ? <div className={styles.tableWrap}><table><thead><tr><th>Товар</th><th>Склад</th><th>Остаток</th><th></th></tr></thead>
          <tbody>{data.missingCosts.map((s) => <tr key={s.id}><td>{s.name} · {s.sku}</td><td>{s.warehouse}</td><td>{s.quantity}</td><td><button onClick={() => open({ type: 'cost', stock: s })}>Указать цену</button></td></tr>)}</tbody></table></div> : <Empty>Для имеющихся остатков себестоимость указана.</Empty>}
      </section>}
      {tab === 'reports' && <section className={styles.panel}><div className={styles.sectionHead}><div><h2>Отчёт для бухгалтера</h2><p>Обзор, дневные итоги и журнал в формате Excel XML.</p></div>
        <button className={styles.primary} onClick={() => downloadWorkbook(data)}><Download size={16} />Скачать для Excel</button></div>
        <p className={styles.hint}>Выгрузка содержит внутренний учёт. Для налоговой отчётности потребуется отдельная сверка с бухгалтером.</p></section>}
      {!['costs', 'purchases'].includes(tab) && <section className={styles.panel}>
        <div className={styles.sectionHead}><div><h2>{tab === 'sales' ? 'Журнал продаж' : tab === 'expenses' ? 'Журнал расходов' : 'Журнал операций'}</h2><p>Записи за выбранный период.</p></div>
          {tab !== 'reports' && <button onClick={() => download(visibleRows, from, to)}><Download size={16} />CSV</button>}</div>
        {visibleRows.length ? <div className={styles.tableWrap}><table><thead><tr><th>Дата</th><th>Операция</th><th>Сумма</th><th>Счёт</th><th>Примечание</th><th></th></tr></thead>
          <tbody>{visibleRows.map((r) => <tr key={r.id} className={r.voided ? styles.voided : ''}><td>{r.day}</td><td>{labels[r.kind] ?? r.kind}{r.voided ? ' · отменено' : ''}</td>
            <td>{money(r.amount)}</td><td>{r.accountName}{r.targetName ? ' → ' + r.targetName : ''}</td><td>{r.note || r.category}</td>
            <td>{r.hasAttachment && <button onClick={() => void openReceipt(r.id)}>Чек</button>} {!readOnly && !r.voided && !r.id.includes(':') && <button onClick={() => open({ type: 'void', row: r })}>Отменить</button>}</td></tr>)}</tbody></table></div> : <Empty>За этот период операций нет.</Empty>}
      </section>}
    </>}
    {!preview && (tab === 'overview' || tab === 'sales' || query.isError) && <OrderSnapshot key={from + ':' + to} from={from} to={to} />}
    {modal && <div className={styles.backdrop} onMouseDown={(e) => { if (e.target === e.currentTarget && !mutation.isPending) setModal(null); }}>
      <section className={styles.dialog} role="dialog" aria-modal="true" aria-label={modalTitle}>
        <div className={styles.sectionHead}><h2>{modalTitle}</h2><button onClick={() => setModal(null)} aria-label="Закрыть"><X size={18} /></button></div>
        <form onSubmit={submit} className={styles.form}>
          {modal.type === 'account' && <><Field label="Название счёта">{input('name', 'text', true)}</Field>
            <Field label="Тип"><select value={form.kind ?? 'CASH'} onChange={(e) => change('kind', e.target.value)}><option value="CASH">Наличная касса</option><option value="BANK">Банковский счёт</option></select></Field>
            <Field label="Склад торговой точки"><select value={form.warehouseId ?? ''} onChange={(e) => change('warehouseId', e.target.value)}>
              <option value="">Без склада</option>{options.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>
            <Field label="Название точки, если склад не выбран">{input('location')}</Field></>}
          {modal.type === 'entry' && <>
            <Field label="Дата">{input('day', 'date', true, { max: today })}</Field>
            <Field label={modal.kind === 'TRANSFER' ? 'Откуда' : 'Касса или счёт'}>{accountSelect('accountId', modal.kind === 'TRANSFER')}</Field>
            {modal.kind === 'TRANSFER' && <Field label="Куда">{accountSelect('targetId', true)}</Field>}
            {modal.kind === 'SALE' && <Field label="Способ записи"><select value={saleMode} onChange={(e) => setSaleMode(e.target.value as 'items' | 'total')}>
              <option value="items">По товарам со склада</option><option value="total">Дневной итог</option></select></Field>}
            {(modal.kind !== 'SALE' || saleMode === 'total') && <Field label="Сумма, сом">{input('amount', 'number', true, { min: modal.kind === 'OPENING' ? 0 : 0.01, step: '0.01' })}</Field>}
            {modal.kind === 'SALE' && saleMode === 'total' && <><Field label="Количество товаров">{input('units', 'number', true, { min: 1, step: 1 })}</Field>
              <Field label="Общая себестоимость, сом (если известна)">{input('cost', 'number', false, { min: 0, step: '0.01' })}</Field></>}
            {modal.kind === 'SALE' && saleMode === 'items' && <>
              {!selectedAccount?.warehouseId && <p className={styles.warning}>Для продажи по товарам создайте кассу с привязанным складом.</p>}
              <Field label="Поиск товара"><input value={stockSearch} onChange={(e) => setStockSearch(e.target.value)} placeholder="Название или артикул" /></Field>
              <Field label="Товар"><select value={selectedStock} onChange={(e) => setSelectedStock(e.target.value)}>
                <option value="">Выберите товар</option>{options.stocks.filter((s) => !saleLines.some((l) => l.stockId === s.id)).map((s) =>
                  <option key={s.id} value={s.id}>{s.name} · {s.sku} · доступно {s.available}</option>)}</select></Field>
              <button type="button" disabled={!selectedStock} onClick={() => {
                const stock = options.stocks.find((s) => s.id === selectedStock);
                if (stock) setSaleLines((lines) => [...lines, { stockId: stock.id, name: stock.name, available: stock.available, quantity: '1', unitPrice: '' }]);
                setSelectedStock('');
              }}><Plus size={16} />Добавить товар</button>
              {saleLines.map((line, index) => <div className={styles.saleLine} key={line.stockId}><strong>{line.name}</strong>
                <Field label="Количество"><input type="number" required min="1" max={line.available} step="1" value={line.quantity}
                  onChange={(e) => setSaleLines((list) => list.map((l, i) => i === index ? { ...l, quantity: e.target.value } : l))} /></Field>
                <Field label="Цена за единицу, сом"><input type="number" required min="0.01" step="0.01" value={line.unitPrice}
                  onChange={(e) => setSaleLines((list) => list.map((l, i) => i === index ? { ...l, unitPrice: e.target.value } : l))} /></Field>
                <button type="button" onClick={() => setSaleLines((list) => list.filter((_, i) => i !== index))}>Убрать</button></div>)}
              <strong>Итого {money(saleLines.reduce((n, l) => n + Number(l.quantity) * Number(l.unitPrice), 0))}</strong>
            </>}
            <Field label="Категория">{input('category', 'text', true, { list: 'finance-categories' })}</Field>
            <datalist id="finance-categories">{(modal.kind === 'EXPENSE' ? ['Аренда', 'Зарплата', 'Доставка', 'Электричество', 'Реклама', 'Прочее'] : [labels[modal.kind] ?? 'Прочее']).map((category) => <option key={category} value={category} />)}</datalist>
            <Field label="Комментарий">{input('note')}</Field>
            {modal.kind === 'EXPENSE' && <Field label="Ссылка на чек (необязательно)">{input('receiptUrl', 'url')}</Field>}
            {['EXPENSE', 'PURCHASE'].includes(modal.kind) && <Field label="Прикрепить чек, изображение или PDF до 3 МБ">
              <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => {
                const selected = e.target.files?.[0] ?? null;
                if (selected && selected.size > 3 * 1024 * 1024) { setFormError('Чек должен быть меньше 3 МБ.'); e.target.value = ''; setFile(null); }
                else { setFormError(''); setFile(selected); }
              }} />
            </Field>}
          </>}
          {modal.type === 'close' && <><Field label="Касса или счёт">{accountSelect('accountId')}</Field><Field label="Дата">{input('day', 'date', true, { max: today })}</Field>
            <Field label="Фактический остаток, сом">{input('counted', 'number', true, { min: 0, step: '0.01' })}</Field><Field label="Комментарий">{input('note')}</Field>
            <p className={styles.hint}>После закрытия операции за этот день и более ранние даты изменять нельзя.</p></>}
          {modal.type === 'cost' && <><p>{modal.stock.name} · {modal.stock.warehouse} · {modal.stock.quantity} шт.</p>
            <Field label="Цена за единицу, сом">{input('unitCost', 'number', true, { min: 0, step: '0.0001' })}</Field>
            <Field label="Основание цены">{input('note', 'text', true)}</Field></>}
          {modal.type === 'void' && <><p>{labels[modal.row.kind]} · {money(modal.row.amount)}</p><Field label="Причина отмены">{input('reason', 'text', true)}</Field></>}
          {formError && <p className={styles.warning} role="alert">{formError}</p>}
          <div className={styles.actions}><button type="button" onClick={() => setModal(null)}>Отмена</button><button className={styles.primary} disabled={mutation.isPending || (modal.type === 'entry' && modal.kind === 'SALE' && saleMode === 'items' && (!saleLines.length || (!preview && !selectedAccount?.warehouseId)))} type="submit">{mutation.isPending ? 'Сохраняем…' : 'Сохранить'}</button></div>
        </form>
      </section>
    </div>}
  </main>;
}
