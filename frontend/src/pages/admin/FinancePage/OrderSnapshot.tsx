import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/services/api';
import styles from './FinancePage.module.css';

type Snapshot = {
  count: number; page: number; pages: number;
  statuses: Array<{ status: string; count: number }>;
  orders: Array<{ id: string; orderNumber: string; createdAt: string; status: string; total: number; currency: string; paymentStatuses: string[] }>;
};
const statusLabels: Record<string, string> = {
  PENDING: 'Ожидает подтверждения', CONFIRMED: 'Подтверждён', PROCESSING: 'В обработке', READY: 'Готов к выдаче',
  SHIPPED: 'Отправлен', DELIVERED: 'Доставлен', CANCELLED: 'Отменён', REFUNDED: 'Возврат',
};
const paymentLabels: Record<string, string> = {
  PENDING: 'Ожидает оплаты', PROCESSING: 'В обработке', COMPLETED: 'Оплачено', FAILED: 'Ошибка оплаты', REFUNDED: 'Возвращено', CANCELLED: 'Отменено',
};
const dateFormat = new Intl.DateTimeFormat('ru-KG', { dateStyle: 'medium', timeZone: 'Asia/Bishkek' });
const numberFormat = new Intl.NumberFormat('ru-KG', { maximumFractionDigits: 2 });

export function OrderSnapshot({ from, to }: { from: string; to: string }) {
  const [allTime, setAllTime] = useState(true);
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['admin', 'finance-order-snapshot', allTime ? 'all' : from, allTime ? 'all' : to, page],
    queryFn: () => apiClient.get<Snapshot>('/finance/orders', { params: { page, ...(!allTime ? { from, to } : {}) } }),
    enabled: allTime || (!!from && !!to && from <= to),
    refetchInterval: 30_000,
  });
  return <section className={styles.panel} aria-labelledby="finance-orders-title">
    <div className={styles.sectionHead}>
      <div><h2 id="finance-orders-title">Существующие заказы</h2><p>Заказы из магазина по дате создания. Суммы заказов могут отличаться от полученной выручки.</p></div>
      <button onClick={() => { setAllTime((value) => !value); setPage(1); }}>{allTime ? 'Выбранный период' : 'За всё время'}</button>
    </div>
    <p className={styles.hint}>{allTime ? 'Показаны все заказы, включая ожидающие оплаты и отменённые.' : `Период ${from} — ${to}.`}</p>
    {query.isLoading && <div className={styles.empty}>Загружаем заказы…</div>}
    {query.isError && <div className={styles.warning} role="alert">Не удалось загрузить заказы. <button onClick={() => void query.refetch()}>Повторить</button></div>}
    {query.data && <>
      <div className={styles.actions}><strong>Всего заказов {query.data.count}</strong>
        {query.data.statuses.map((s) => <span key={s.status}>{statusLabels[s.status] ?? s.status} · {s.count}</span>)}
      </div>
      {query.data.orders.length ? <div className={styles.tableWrap}><table>
        <thead><tr><th>Заказ</th><th>Дата</th><th>Статус</th><th>Оплата</th><th>Сумма заказа</th></tr></thead>
        <tbody>{query.data.orders.map((order) => <tr key={order.id}>
          <td>{order.orderNumber}</td><td>{dateFormat.format(new Date(order.createdAt))}</td>
          <td>{statusLabels[order.status] ?? order.status}</td>
          <td>{order.paymentStatuses.length ? order.paymentStatuses.map((s) => paymentLabels[s] ?? s).join(', ') : 'Нет записи об оплате'}</td>
          <td>{numberFormat.format(order.total)} {order.currency}</td>
        </tr>)}</tbody>
      </table></div> : <div className={styles.empty}>Заказов за этот период нет.</div>}
      {query.data.pages > 1 && <div className={styles.actions}>
        <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Назад</button>
        <span>{page} из {query.data.pages}</span>
        <button disabled={page >= query.data.pages} onClick={() => setPage((p) => p + 1)}>Далее</button>
      </div>}
    </>}
  </section>;
}
