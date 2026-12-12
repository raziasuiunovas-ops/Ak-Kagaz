import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, ArrowDownRight, ArrowUpRight, CalendarDays, Eye, Info, Package, RefreshCw, ShoppingCart, Truck, Wallet } from 'lucide-react';
import { Select } from '@/components/Select';
import { apiClient } from '@/services/api';
import styles from './AnalyticsPage.module.css';

type Metric = { current: number; previous: number; changePercent: number | null };
interface AnalyticsResponse {
  periodDays: number;
  range: { from: string; to: string };
  generatedAt: string;
  metrics: {
    revenue: Metric;
    orders: Metric;
    salesOrders: Metric;
    averageCheck: number;
    completedOrders: number;
    buyers: number;
    newCustomers: number;
    productCardViewers: number;
    productViewsAllTime: number;
  };
  salesTrend: Array<{ date: string; orders: number; revenue: number }>;
  orderStatuses: Array<{ status: string; count: number }>;
  fulfillment: Array<{ type: string; count: number }>;
  topProducts: Array<{
    productId: string;
    sku: string;
    name: string;
    thumbnailUrl: string | null;
    quantity: number;
    revenue: number;
  }>;
  googleAnalytics: { measurementIdConfigured: boolean; reportsApiConfigured: boolean };
}

const moneyFormat = new Intl.NumberFormat('ru-KG', { maximumFractionDigits: 0 });
const numberFormat = new Intl.NumberFormat('ru-KG');
const shortDateFormat = new Intl.DateTimeFormat('ru-KG', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const fullDateFormat = new Intl.DateTimeFormat('ru-KG', { dateStyle: 'medium', timeZone: 'Asia/Bishkek' });
const statusLabels: Record<string, string> = {
  PENDING: 'Ожидают подтверждения', CONFIRMED: 'Подтверждены', PROCESSING: 'В обработке',
  READY: 'Готовы к выдаче', SHIPPED: 'Отправлены', DELIVERED: 'Доставлены',
  CANCELLED: 'Отменены', REFUNDED: 'Возвраты',
};

function formatMoney(value: number) {
  return `${moneyFormat.format(value)} сом`;
}

function formatDate(date: string) {
  return shortDateFormat.format(new Date(`${date}T12:00:00Z`));
}

function formatChange(value: number | null) {
  if (value === null) return 'Нет данных для сравнения';
  if (value === 0) return 'Без изменений к прошлому периоду';
  return `${value > 0 ? '+' : ''}${new Intl.NumberFormat('ru-KG', { maximumFractionDigits: 1 }).format(value)}% к прошлому периоду`;
}

function Change({ value }: { value: number | null }) {
  if (value === null || value === 0) return <span className={styles.changeMuted}>{formatChange(value)}</span>;
  const positive = value > 0;
  const Icon = positive ? ArrowUpRight : ArrowDownRight;
  return <span className={positive ? styles.changePositive : styles.changeNegative}><Icon size={15} />{formatChange(value)}</span>;
}

function AnalyticsSkeleton() {
  return (
    <div className={styles.page}>
      <div className={styles.heading}><div><h1 className={styles.title}>Аналитика</h1><p className={styles.subtitle}>Загружаю данные магазина…</p></div></div>
      <div className={styles.statsGrid}>{[1, 2, 3, 4].map((item) => <div className={styles.skeletonCard} key={item} />)}</div>
      <div className={styles.loadingPanel} />
    </div>
  );
}

export function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['admin', 'analytics', days],
    queryFn: () => apiClient.get<AnalyticsResponse>('/orders/admin/analytics', { params: { days } }),
    staleTime: 60_000,
    refetchInterval: 60_000,
  });

  if (isLoading) return <AnalyticsSkeleton />;
  if (error || !data) {
    return (
      <main className={styles.page}>
        <div className={styles.heading}><div><h1 className={styles.title}>Аналитика</h1><p className={styles.subtitle}>Данные магазина за выбранный период</p></div></div>
        <section className={styles.errorState} role="alert">
          <strong>Не удалось загрузить аналитику</strong>
          <span>Проверьте подключение и права доступа к разделу, затем попробуйте ещё раз.</span>
          <button className={styles.secondaryButton} type="button" onClick={() => void refetch()}>Повторить загрузку</button>
        </section>
      </main>
    );
  }

  const maxRevenue = Math.max(...data.salesTrend.map((day) => day.revenue), 1);
  const maxStatusCount = Math.max(...data.orderStatuses.map((status) => status.count), 1);
  const totalFulfillment = data.fulfillment.reduce((sum, item) => sum + item.count, 0);

  return (
    <main className={styles.page}>
      <div className={styles.heading}>
        <div>
          <h1 className={styles.title}>Аналитика</h1>
          <p className={styles.subtitle}>Продажи, покупатели и просмотры по реальным данным магазина · {fullDateFormat.format(new Date(`${data.range.from}T12:00:00+06:00`))} — {fullDateFormat.format(new Date(`${data.range.to}T12:00:00+06:00`))}</p>
        </div>
        <div className={styles.toolbar}>
          <div className={styles.rangeSelect}>
            <CalendarDays size={17} aria-hidden="true" />
            <Select
              className={styles.rangeMenu}
              triggerClassName={styles.rangeTrigger}
              ariaLabel="Период аналитики"
              value={String(days)}
              onChange={(value) => setDays(Number(value))}
              options={[
                { value: '7', label: '7 дней' },
                { value: '30', label: '30 дней' },
                { value: '90', label: '90 дней' },
              ]}
            />
          </div>
          <button className={styles.refreshButton} type="button" onClick={() => void refetch()} disabled={isFetching} aria-label="Обновить аналитику" title="Обновить аналитику">
            <RefreshCw size={17} className={isFetching ? styles.spinning : undefined} /> <span>Обновить</span>
          </button>
        </div>
      </div>

      <div className={styles.statsGrid}>
        <article className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.blue}`}><Wallet size={23} /></div>
          <div className={styles.statBody}><span className={styles.statLabel}>Выручка</span><strong className={styles.statValue}>{formatMoney(data.metrics.revenue.current)}</strong><Change value={data.metrics.revenue.changePercent} /></div>
        </article>
        <article className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.green}`}><ShoppingCart size={23} /></div>
          <div className={styles.statBody}><span className={styles.statLabel}>Продажи</span><strong className={styles.statValue}>{numberFormat.format(data.metrics.salesOrders.current)}</strong><Change value={data.metrics.salesOrders.changePercent} /></div>
        </article>
        <article className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.orange}`}><Activity size={23} /></div>
          <div className={styles.statBody}><span className={styles.statLabel}>Средний чек</span><strong className={styles.statValue}>{formatMoney(data.metrics.averageCheck)}</strong><span className={styles.changeMuted}>По подтверждённым заказам</span></div>
        </article>
        <article className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.violet}`}><Eye size={23} /></div>
          <div className={styles.statBody}><span className={styles.statLabel}>Зрители карточек</span><strong className={styles.statValue}>{numberFormat.format(data.metrics.productCardViewers)}</strong><span className={styles.changeMuted}>Уникальные профили и сессии</span></div>
        </article>
      </div>

      <section className={styles.panel} aria-labelledby="sales-title">
        <div className={styles.panelHeading}>
          <div><h2 id="sales-title">Динамика продаж</h2><p>Выручка по дням, KGS · отмены и возвраты не включены</p></div>
          <span className={styles.periodBadge}>Последние {data.periodDays} дней</span>
        </div>
        {data.metrics.salesOrders.current === 0 ? (
          <div className={styles.emptyState}>За этот период подтверждённых продаж пока нет. График заполнится автоматически с новыми заказами.</div>
        ) : (
          <div className={styles.chartScroller}>
            <div className={styles.chart} role="img" aria-label={`Выручка по дням за последние ${data.periodDays} дней`}>
              {data.salesTrend.map((day) => (
                <div className={styles.chartDay} key={day.date} title={`${formatDate(day.date)} · ${formatMoney(day.revenue)} · ${day.orders} заказов`}>
                  <div className={styles.barTrack}><div className={styles.bar} style={{ height: `${day.revenue ? Math.max(day.revenue / maxRevenue * 100, 3) : 0}%` }} /></div>
                  {(data.periodDays <= 7 || data.periodDays === 30 && new Date(`${day.date}T12:00:00Z`).getUTCDate() % 5 === 1 || data.periodDays === 90 && new Date(`${day.date}T12:00:00Z`).getUTCDate() === 1) && <span className={styles.chartDate}>{formatDate(day.date)}</span>}
                </div>
              ))}
            </div>
          </div>
        )}
        <div className={styles.chartFooter}><span><i className={styles.legendDot} /> Выручка в сомах</span><span>{numberFormat.format(data.metrics.completedOrders)} доставлено</span></div>
      </section>

      <div className={styles.detailsGrid}>
        <section className={styles.panel} aria-labelledby="orders-status-title">
          <div className={styles.panelHeading}><div><h2 id="orders-status-title">Статусы заказов</h2><p>Все заказы, созданные за выбранный период</p></div></div>
          <div className={styles.statusList}>
            {data.orderStatuses.map((item) => (
              <div className={styles.statusRow} key={item.status}>
                <div className={styles.statusLabel}><span>{statusLabels[item.status] ?? item.status}</span><strong>{numberFormat.format(item.count)}</strong></div>
                <div className={styles.statusTrack}><div className={`${styles.statusBar} ${styles[`status_${item.status}`] ?? ''}`} style={{ width: `${item.count ? Math.max(item.count / maxStatusCount * 100, 2) : 0}%` }} /></div>
              </div>
            ))}
          </div>
          <p className={styles.panelFootnote}>Покупателей: {numberFormat.format(data.metrics.buyers)} · новых за период: {numberFormat.format(data.metrics.newCustomers)}</p>
        </section>

        <section className={styles.panel} aria-labelledby="fulfillment-title">
          <div className={styles.panelHeading}><div><h2 id="fulfillment-title">Получение заказов</h2><p>Как покупатели выбрали получить заказ</p></div></div>
          {totalFulfillment === 0 ? <div className={styles.emptyStateCompact}>Заказов за период нет.</div> : (
            <div className={styles.fulfillmentList}>
              {data.fulfillment.map((item) => {
                const isDelivery = item.type === 'DELIVERY';
                const Icon = isDelivery ? Truck : Package;
                return <div className={styles.fulfillmentRow} key={item.type}><span className={styles.fulfillmentIcon}><Icon size={19} /></span><div className={styles.fulfillmentInfo}><span>{isDelivery ? 'Доставка' : 'Самовывоз'}</span><div className={styles.statusTrack}><div className={styles.statusBar} style={{ width: `${item.count / totalFulfillment * 100}%` }} /></div></div><strong>{numberFormat.format(item.count)}</strong><small>{Math.round(item.count / totalFulfillment * 100)}%</small></div>;
              })}
            </div>
          )}
          <p className={styles.panelFootnote}>Всего заказов за период: {numberFormat.format(data.metrics.orders.current)}</p>
        </section>
      </div>

      <section className={styles.panel} aria-labelledby="top-products-title">
        <div className={styles.panelHeading}><div><h2 id="top-products-title">Популярные товары</h2><p>По количеству проданных единиц в подтверждённых заказах</p></div></div>
        {data.topProducts.length === 0 ? <div className={styles.emptyStateCompact}>За период ещё нет продаж товаров.</div> : (
          <div className={styles.tableScroller}><table className={styles.table}><thead><tr><th>Товар</th><th>Артикул</th><th>Продано</th><th>Выручка</th></tr></thead><tbody>
            {data.topProducts.map((product) => <tr key={product.productId}><td><div className={styles.productCell}>{product.thumbnailUrl ? <img src={product.thumbnailUrl} alt="" /> : <span className={styles.productPlaceholder}><Package size={17} /></span>}<strong>{product.name}</strong></div></td><td>{product.sku}</td><td>{numberFormat.format(product.quantity)}</td><td className={styles.moneyCell}>{formatMoney(product.revenue)}</td></tr>)}
          </tbody></table></div>
        )}
      </section>

      <section className={styles.gaNotice} aria-label="Статус Google Analytics">
        <Info size={20} />
        <div><strong>{data.googleAnalytics.measurementIdConfigured ? 'Google Analytics 4: настроен частично' : 'Google Analytics 4: не подключён к отчётам админки'}</strong>
          <p>{data.googleAnalytics.reportsApiConfigured
            ? 'Параметры доступа к GA4 Data API есть в настройках сервера, но загрузка отчётов и отправка событий с сайта пока не подключены в коде. На этой странице показана аналитика по базе магазина.'
            : data.googleAnalytics.measurementIdConfigured
              ? 'В настройках сервера найден Measurement ID, но код сайта пока не отправляет события в GA4, а доступ к Data API для исторических отчётов не настроен. Здесь отображаются заказы и сохранённые просмотры карточек.'
              : 'Параметры GA4 не найдены, поэтому цифры посещаемости здесь не показываются. Аналитика ниже строится по реальным заказам и сохранённым просмотрам карточек.'}</p>
          <span>Просмотры карточек за всё время в базе: {numberFormat.format(data.metrics.productViewsAllTime)} · страница обновляется автоматически раз в минуту</span>
        </div>
      </section>

      <p className={styles.updatedAt}>Обновлено {new Intl.DateTimeFormat('ru-KG', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bishkek' }).format(new Date(data.generatedAt))}</p>
    </main>
  );
}
