import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { StatCard } from '@/components/StatCard';
import { apiClient } from '@/services/api';
import styles from './DashboardPage.module.css';

interface DashboardResponse {
  overview: {
    totalOrders: number;
    saleOrders: number;
    revenue: number;
    currency: string;
    customers: number;
  };
  salesByDay: Array<{ date: string; orders: number; revenue: number }>;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    status: string;
    total: number;
    currency: string;
    createdAt: string;
    itemCount: number;
    customerName: string;
  }>;
  lowStockProducts: Array<{
    name: string;
    slug: string;
    thumbnailUrl: string | null;
    available: number;
    minimum: number;
  }>;
}

const currencyFormat = new Intl.NumberFormat('ru-KG', { maximumFractionDigits: 0 });
const dateFormat = new Intl.DateTimeFormat('ru-KG', { dateStyle: 'medium', timeZone: 'Asia/Bishkek' });
const chartDateFormat = new Intl.DateTimeFormat('ru-KG', { day: 'numeric', month: 'short', timeZone: 'UTC' });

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

function formatMoney(value: number, currency: string) {
  return `${currencyFormat.format(value)} ${currency}`;
}

function formatChartDate(date: string) {
  return chartDateFormat.format(new Date(`${date}T12:00:00Z`));
}

export function DashboardPage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: () => apiClient.get<DashboardResponse>('/orders/admin/dashboard'),
    staleTime: 60_000,
  });

  if (isLoading) {
    return (
      <div className={styles.dashboard}>
        <h1 className={styles.title}>Панель управления</h1>
        <p className={styles.message}>Загружаю реальные данные заказов и остатков…</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className={styles.dashboard}>
        <h1 className={styles.title}>Панель управления</h1>
        <div className={styles.errorState} role="alert">
          <p>Не удалось загрузить статистику из базы данных.</p>
          <button className={styles.retryButton} type="button" onClick={() => void refetch()}>
            Попробовать ещё раз
          </button>
        </div>
      </div>
    );
  }

  const maxDailyRevenue = Math.max(...data.salesByDay.map((day) => day.revenue), 1);

  return (
    <div className={styles.dashboard}>
      <h1 className={styles.title}>Панель управления</h1>

      <div className={styles.statsGrid}>
        <StatCard title="Заказы" value={currencyFormat.format(data.overview.totalOrders)} icon="shopping_cart" color="blue" />
        <StatCard title="Продажи" value={currencyFormat.format(data.overview.saleOrders)} icon="trending_up" color="green" subtitle="подтверждены или в работе" />
        <StatCard title="Выручка" value={currencyFormat.format(data.overview.revenue)} icon="payments" color="orange" subtitle={data.overview.currency} />
        <StatCard title="Покупатели" value={currencyFormat.format(data.overview.customers)} icon="people" color="orange" subtitle="с подтверждённой покупкой" />
      </div>

      <section className={styles.section} aria-labelledby="sales-title">
        <div className={styles.sectionHeader}>
          <div>
            <h2 className={styles.sectionTitle} id="sales-title">Продажи за последние 7 дней</h2>
            <p className={styles.sectionHint}>По подтверждённым заказам, без отмен и возвратов</p>
          </div>
        </div>
        <div className={styles.chart} role="img" aria-label="Выручка по дням за последние семь дней">
          {data.salesByDay.map((day) => (
            <div className={styles.chartDay} key={day.date}>
              <span className={styles.chartValue}>{day.revenue ? currencyFormat.format(day.revenue) : '—'}</span>
              <div className={styles.barTrack}>
                <div
                  className={styles.bar}
                  style={{ height: `${Math.max((day.revenue / maxDailyRevenue) * 100, day.revenue ? 8 : 2)}%` }}
                  title={`${day.orders} заказ(ов)`}
                />
              </div>
              <span className={styles.chartDate}>{formatChartDate(day.date)}</span>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="orders-title">
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle} id="orders-title">Последние заказы</h2>
          <Link className={styles.sectionLink} to="/admin/orders">Все заказы</Link>
        </div>
        {data.recentOrders.length === 0 ? (
          <div className={styles.emptyState}>В базе пока нет заказов.</div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Заказ</th>
                  <th>Покупатель</th>
                  <th>Статус</th>
                  <th>Позиции</th>
                  <th>Сумма</th>
                  <th>Дата</th>
                </tr>
              </thead>
              <tbody>
                {data.recentOrders.map((order) => (
                  <tr key={order.id}>
                    <td className={styles.orderNumber}>{order.orderNumber}</td>
                    <td>{order.customerName}</td>
                    <td><span className={`${styles.status} ${styles[`status_${order.status}`] ?? ''}`}>{statusLabels[order.status] ?? order.status}</span></td>
                    <td>{order.itemCount}</td>
                    <td className={styles.amount}>{formatMoney(order.total, order.currency)}</td>
                    <td>{dateFormat.format(new Date(order.createdAt))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className={styles.section} aria-labelledby="stock-title">
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle} id="stock-title">Товары с низким остатком</h2>
        </div>
        {data.lowStockProducts.length === 0 ? (
          <div className={styles.emptyState}>Нет товаров ниже заданного минимального остатка.</div>
        ) : (
          <div className={styles.stockList}>
            {data.lowStockProducts.map((product) => (
              <div className={styles.stockItem} key={product.slug}>
                {product.thumbnailUrl ? <img className={styles.stockImage} src={product.thumbnailUrl} alt="" /> : <div className={styles.stockImagePlaceholder} aria-hidden="true" />}
                <div className={styles.stockInfo}>
                  <strong>{product.name}</strong>
                  <span>Доступно: {product.available} · минимум: {product.minimum}</span>
                </div>
                <span className={styles.stockWarning}>Низкий остаток</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
