import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { Select } from '@/components/Select';
import { StatCard } from '@/components/StatCard';
import { apiClient } from '@/services/api';
import styles from './OrdersPage.module.css';

interface OrderSummary {
  total: number;
  processing: number;
  completed: number;
  cancelled: number;
}

interface OrderRecord {
  id: string;
  orderNumber: string;
  status: string;
  fulfillmentType: 'DELIVERY' | 'PICKUP';
  total: number | string;
  currency: string;
  createdAt: string;
  items: Array<{
    id: string;
    quantity: number;
    product: {
      translations: Array<{ locale: string; name: string }>;
    };
  }>;
  user: {
    email: string;
    profile: { firstName: string | null; lastName: string | null } | null;
  };
}

interface OrdersResponse {
  data: OrderRecord[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

const pageSize = 20;
const currencyFormat = new Intl.NumberFormat('ru-KG', { maximumFractionDigits: 2 });
const dateFormat = new Intl.DateTimeFormat('ru-KG', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Bishkek',
});

const statusLabels: Record<string, string> = {
  PENDING: 'Ожидает подтверждения',
  CONFIRMED: 'Подтверждён',
  PROCESSING: 'В обработке',
  READY: 'Готов к выдаче',
  SHIPPED: 'Отправлен',
  DELIVERED: 'Доставлен',
  CANCELLED: 'Отменён',
  REFUNDED: 'Возврат',
};

const statusClasses: Record<string, string> = {
  PENDING: styles.statusPending ?? '',
  CONFIRMED: styles.statusConfirmed ?? '',
  PROCESSING: styles.statusProcessing ?? '',
  READY: styles.statusReady ?? '',
  SHIPPED: styles.statusShipped ?? '',
  DELIVERED: styles.statusDelivered ?? '',
  CANCELLED: styles.statusCancelled ?? '',
  REFUNDED: styles.statusRefunded ?? '',
};

const statusOptions = [
  ['PENDING', 'Ожидает подтверждения'],
  ['CONFIRMED', 'Подтверждён'],
  ['PROCESSING', 'В обработке'],
  ['READY', 'Готов к выдаче'],
  ['SHIPPED', 'Отправлен'],
  ['DELIVERED', 'Доставлен'],
  ['CANCELLED', 'Отменён'],
  ['REFUNDED', 'Возврат'],
] as const;

function formatMoney(value: number | string, currency: string) {
  return `${currencyFormat.format(Number(value))} ${currency}`;
}

function customerName(order: OrderRecord) {
  const name = [order.user.profile?.firstName, order.user.profile?.lastName]
    .filter(Boolean)
    .join(' ');
  return name || order.user.email;
}

function productName(item: OrderRecord['items'][number]) {
  return item.product.translations.find((translation) => translation.locale === 'ru')?.name
    ?? item.product.translations[0]?.name
    ?? 'Товар';
}

export function OrdersPage() {
  const [page, setPage] = useState(1);
  const [filterStatus, setFilterStatus] = useState('');

  const summary = useQuery({
    queryKey: ['admin', 'orders-summary'],
    queryFn: () => apiClient.get<OrderSummary>('/orders/admin/summary'),
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });

  const orders = useQuery({
    queryKey: ['admin', 'orders', page, filterStatus],
    queryFn: () => apiClient.get<OrdersResponse>('/orders', {
      params: {
        page,
        limit: pageSize,
        ...(filterStatus ? { status: filterStatus } : {}),
      },
    }),
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });

  const refresh = () => {
    void Promise.all([summary.refetch(), orders.refetch()]);
  };

  const totalPages = Math.max(orders.data?.meta.totalPages ?? 1, 1);

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Заказы</h1>
          <p className={styles.subtitle}>Список обновляется автоматически каждые 15 секунд.</p>
        </div>
        <button className={styles.refreshButton} type="button" onClick={refresh} disabled={summary.isFetching || orders.isFetching}>
          <RefreshCw size={17} className={summary.isFetching || orders.isFetching ? styles.spinning : undefined} />
          Обновить
        </button>
      </div>

      <div className={styles.statsGrid}>
        <StatCard title="Всего заказов" value={summary.data?.total ?? (summary.isError ? '—' : '…')} icon="shopping_cart" color="blue" />
        <StatCard title="В обработке" value={summary.data?.processing ?? (summary.isError ? '—' : '…')} icon="pending" color="orange" />
        <StatCard title="Завершено" value={summary.data?.completed ?? (summary.isError ? '—' : '…')} icon="check_circle" color="green" />
        <StatCard title="Отменено" value={summary.data?.cancelled ?? (summary.isError ? '—' : '…')} icon="cancel" color="orange" />
      </div>

      {summary.error && (
        <div className={styles.error} role="alert">
          Не удалось загрузить сводку заказов. <button type="button" onClick={() => void summary.refetch()}>Повторить</button>
        </div>
      )}

      <section className={styles.content} aria-labelledby="orders-list-title">
        <div className={styles.sectionHeader}>
          <div>
            <h2 className={styles.sectionTitle} id="orders-list-title">Список заказов</h2>
            {orders.data && <span className={styles.resultCount}>Найдено: {orders.data.meta.total}</span>}
          </div>
          <div className={styles.filterLabel}>
            <span>Статус</span>
            <Select
              className={styles.filterSelect}
              value={filterStatus}
              ariaLabel="Статус заказов"
              onChange={(value) => {
                setFilterStatus(value);
                setPage(1);
              }}
              options={[
                { value: '', label: 'Все заказы' },
                ...statusOptions.map(([value, label]) => ({ value, label })),
              ]}
            />
          </div>
        </div>

        {orders.isLoading ? (
          <div className={styles.state}>Загружаю заказы…</div>
        ) : orders.error ? (
          <div className={styles.state} role="alert">
            <p>Не удалось загрузить заказы из базы данных.</p>
            <button className={styles.retryButton} type="button" onClick={() => void orders.refetch()}>Попробовать ещё раз</button>
          </div>
        ) : !orders.data?.data.length ? (
          <div className={styles.state}>
            {filterStatus ? 'Заказов с выбранным статусом пока нет.' : 'Заказов пока нет. Новые заказы появятся здесь автоматически.'}
          </div>
        ) : (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Заказ</th>
                    <th>Покупатель</th>
                    <th>Товары</th>
                    <th>Получение</th>
                    <th>Статус</th>
                    <th>Сумма</th>
                    <th>Дата</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.data.data.map((order) => (
                    <tr key={order.id}>
                      <td className={styles.orderNumber}>{order.orderNumber}</td>
                      <td>
                        <div className={styles.customerName}>{customerName(order)}</div>
                        {order.user.profile && <div className={styles.customerEmail}>{order.user.email}</div>}
                      </td>
                      <td>
                        <ul className={styles.items}>
                          {order.items.slice(0, 2).map((item) => (
                            <li key={item.id}>{productName(item)} <span>× {item.quantity}</span></li>
                          ))}
                        </ul>
                        {order.items.length > 2 && <span className={styles.moreItems}>и ещё {order.items.length - 2}</span>}
                      </td>
                      <td>{order.fulfillmentType === 'DELIVERY' ? 'Доставка' : 'Самовывоз'}</td>
                      <td><span className={`${styles.status} ${statusClasses[order.status] ?? ''}`}>{statusLabels[order.status] ?? order.status}</span></td>
                      <td className={styles.amount}>{formatMoney(order.total, order.currency)}</td>
                      <td className={styles.date}>{dateFormat.format(new Date(order.createdAt))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={styles.pagination}>
              <span>Страница {orders.data.meta.page} из {totalPages}</span>
              <div className={styles.paginationButtons}>
                <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1 || orders.isFetching}>Назад</button>
                <button type="button" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page >= totalPages || orders.isFetching}>Дальше</button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
