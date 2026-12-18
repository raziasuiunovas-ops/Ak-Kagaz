import { FormEvent, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Eye, RefreshCw, Search } from 'lucide-react';
import { Select } from '@/components/Select';
import { StatCard } from '@/components/StatCard';
import { apiClient } from '@/services/api';
import { CustomerDetailModal } from './CustomerDetailModal';
import { CustomerTierBadge, CustomerTier } from './CustomerTierBadge';
import styles from './CustomersPage.module.css';

interface CustomerSummary {
  total: number;
  active: number;
  newThisMonth: number;
}

interface CustomerRecord {
  id: string;
  customerNumber: number;
  email: string;
  phone: string | null;
  status: string;
  createdAt: string;
  lastLoginAt: string | null;
  profile: { firstName: string | null; lastName: string | null; middleName: string | null } | null;
  orderCount: number;
  purchasedOrderCount: number;
  totalSpent: number;
  crmStatus: CustomerTier;
}

interface CustomersResponse {
  data: CustomerRecord[];
  pagination: { total: number; page: number; pageSize: number; totalPages: number };
}

type RevenuePeriod = 'month' | 'year' | 'all' | 'custom';

interface CustomerRevenue {
  revenue: number;
  orderCount: number;
  customerCount: number;
  currency: string;
}

const pageSize = 20;
const dateFormat = new Intl.DateTimeFormat('ru-KG', {
  dateStyle: 'medium',
  timeZone: 'Asia/Bishkek',
});
const moneyFormat = new Intl.NumberFormat('ru-KG', { maximumFractionDigits: 2 });

function todayInBishkek() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bishkek', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((entry) => entry.type === type)?.value ?? '';
  return [part('year'), part('month'), part('day')].join('-');
}

function formatMoney(value: number) {
  return moneyFormat.format(value) + ' сом';
}

const statusLabels: Record<string, string> = {
  ACTIVE: 'Активен',
  INACTIVE: 'Неактивен',
  BLOCKED: 'Заблокирован',
  PENDING_VERIFICATION: 'Ожидает подтверждения',
};

const statusClasses: Record<string, string> = {
  ACTIVE: styles.statusActive ?? '',
  INACTIVE: styles.statusInactive ?? '',
  BLOCKED: styles.statusBlocked ?? '',
  PENDING_VERIFICATION: styles.statusPending ?? '',
};

function getCustomerName(customer: CustomerRecord) {
  const name = [customer.profile?.firstName, customer.profile?.middleName, customer.profile?.lastName]
    .filter(Boolean)
    .join(' ');
  return name || 'Имя не указано';
}

function formatDate(value: string | null) {
  return value ? dateFormat.format(new Date(value)) : '—';
}

export function CustomersPage() {
  const [page, setPage] = useState(1);
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [tier, setTier] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [revenuePeriod, setRevenuePeriod] = useState<RevenuePeriod>('month');
  const [fromDate, setFromDate] = useState(() => todayInBishkek().slice(0, 7) + '-01');
  const [toDate, setToDate] = useState(todayInBishkek);
  const validRevenuePeriod = revenuePeriod !== 'custom' || Boolean(fromDate && toDate && fromDate <= toDate);

  const summary = useQuery({
    queryKey: ['admin', 'customer-summary'],
    queryFn: () => apiClient.get<CustomerSummary>('/users/admin/customer-summary'),
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });

  const customers = useQuery({
    queryKey: ['admin', 'customers', page, search, status, tier],
    queryFn: () => apiClient.get<CustomersResponse>('/users/admin/customers', {
      params: {
        page,
        pageSize,
        ...(search ? { search } : {}),
        ...(status ? { status } : {}),
        ...(tier ? { tier } : {}),
      },
    }),
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });

  const revenue = useQuery({
    queryKey: ['admin', 'customer-revenue', revenuePeriod, fromDate, toDate],
    queryFn: () => apiClient.get<CustomerRevenue>('/users/admin/customer-revenue', {
      params: {
        period: revenuePeriod,
        ...(revenuePeriod === 'custom' ? { fromDate, toDate } : {}),
      },
    }),
    enabled: validRevenuePeriod,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  const refresh = () => {
    void Promise.all([summary.refetch(), customers.refetch(), ...(validRevenuePeriod ? [revenue.refetch()] : [])]);
  };

  const applySearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchDraft.trim());
  };

  const totalPages = Math.max(customers.data?.pagination.totalPages ?? 1, 1);
  const isRefreshing = summary.isFetching || customers.isFetching || revenue.isFetching;

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Покупатели</h1>
          <p className={styles.subtitle}>Зарегистрированные покупатели. Данные обновляются автоматически каждые 15 секунд.</p>
        </div>
        <button className={styles.refreshButton} type="button" onClick={refresh} disabled={isRefreshing}>
          <RefreshCw size={17} className={isRefreshing ? styles.spinning : undefined} />
          Обновить
        </button>
      </div>

      <div className={styles.statsGrid}>
        <StatCard title="Всего покупателей" value={summary.data?.total ?? (summary.isError ? '—' : '…')} icon="people" color="blue" />
        <StatCard title="Активных" value={summary.data?.active ?? (summary.isError ? '—' : '…')} icon="check_circle" color="green" />
        <StatCard title="Новых за месяц" value={summary.data?.newThisMonth ?? (summary.isError ? '—' : '…')} icon="person_add" color="orange" />
      </div>

      <section className={styles.revenuePanel} aria-labelledby="customer-revenue-title">
        <div className={styles.revenueHeader}>
          <div>
            <h2 id="customer-revenue-title">Выручка по заказам</h2>
            <p>Оплаченные или полученные заказы по дате оформления; отмены и возвраты исключены.</p>
          </div>
          <div className={styles.revenueFilters} role="group" aria-label="Период выручки">
            {([
              ['month', 'Этот месяц'],
              ['year', 'Этот год'],
              ['all', 'Всё время'],
              ['custom', 'По датам'],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={revenuePeriod === value ? styles.selectedPeriod : undefined}
                aria-pressed={revenuePeriod === value}
                onClick={() => setRevenuePeriod(value)}
              >{label}</button>
            ))}
          </div>
        </div>
        {revenuePeriod === 'custom' && (
          <div className={styles.dateFilters}>
            <label>С <input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} /></label>
            <label>По <input type="date" value={toDate} min={fromDate} onChange={(event) => setToDate(event.target.value)} /></label>
          </div>
        )}
        {!validRevenuePeriod ? (
          <p className={styles.revenueNotice}>Укажите корректный период.</p>
        ) : revenue.isError ? (
          <p className={styles.revenueNotice} role="alert">Не удалось загрузить выручку. <button type="button" onClick={() => void revenue.refetch()}>Повторить</button></p>
        ) : (
          <div className={styles.revenueStats}>
            <div><span>Выручка</span><strong>{revenue.data ? formatMoney(revenue.data.revenue) : '…'}</strong></div>
            <div><span>Заказов</span><strong>{revenue.data?.orderCount ?? '…'}</strong></div>
            <div><span>Покупателей</span><strong>{revenue.data?.customerCount ?? '…'}</strong></div>
          </div>
        )}
      </section>

      {summary.error && (
        <div className={styles.error} role="alert">
          Не удалось загрузить статистику покупателей. <button type="button" onClick={() => void summary.refetch()}>Повторить</button>
        </div>
      )}

      <section className={styles.content} aria-labelledby="customers-list-title">
        <div className={styles.sectionHeader}>
          <div>
            <h2 className={styles.sectionTitle} id="customers-list-title">Список покупателей</h2>
            {customers.data && <span className={styles.resultCount}>Найдено: {customers.data.pagination.total}</span>}
          </div>

          <div className={styles.filters}>
            <form className={styles.searchForm} onSubmit={applySearch} role="search">
              <label className={styles.visuallyHidden} htmlFor="customer-search">Поиск покупателей</label>
              <input
                id="customer-search"
                className={styles.searchInput}
                type="search"
                value={searchDraft}
                onChange={(event) => setSearchDraft(event.target.value)}
                placeholder="Имя, ID, телефон или email"
              />
              <button className={styles.searchButton} type="submit" aria-label="Найти покупателей"><Search size={18} /></button>
            </form>
            <div className={styles.filterLabel}>
              <span>Уровень</span>
              <Select
                className={styles.tierSelect}
                value={tier}
                ariaLabel="Уровень покупателя"
                onChange={(value) => {
                  setTier(value);
                  setPage(1);
                }}
                options={[
                  { value: '', label: 'Все уровни' },
                  { value: 'REGULAR', label: 'Без уровня' },
                  { value: 'SILVER', label: 'SILVER' },
                  { value: 'GOLD', label: 'GOLD' },
                  { value: 'VIP', label: 'VIP' },
                ]}
              />
            </div>
            <div className={styles.filterLabel}>
              <span>Статус аккаунта</span>
              <Select
                className={styles.filterSelect}
                value={status}
                ariaLabel="Статус покупателей"
                onChange={(value) => {
                  setStatus(value);
                  setPage(1);
                }}
                options={[
                  { value: '', label: 'Все статусы' },
                  { value: 'ACTIVE', label: 'Активен' },
                  { value: 'INACTIVE', label: 'Неактивен' },
                  { value: 'BLOCKED', label: 'Заблокирован' },
                  { value: 'PENDING_VERIFICATION', label: 'Ожидает подтверждения' },
                ]}
              />
            </div>
          </div>
        </div>

        {customers.isLoading ? (
          <div className={styles.state}>Загружаю покупателей…</div>
        ) : customers.error ? (
          <div className={styles.state} role="alert">
            <p>Не удалось загрузить покупателей из базы данных.</p>
            <button className={styles.retryButton} type="button" onClick={() => void customers.refetch()}>Попробовать ещё раз</button>
          </div>
        ) : !customers.data?.data.length ? (
          <div className={styles.state}>
            {search || status || tier ? 'Покупатели по выбранным условиям не найдены.' : 'Зарегистрированных покупателей пока нет. Новые появятся здесь автоматически.'}
          </div>
        ) : (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Покупатель</th>
                    <th>Телефон</th>
                    <th>Уровень</th>
                    <th>Покупки</th>
                    <th>Аккаунт</th>
                    <th>Заказов</th>
                    <th>Регистрация</th>
                    <th>Последний вход</th>
                    <th>История</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.data.data.map((customer) => (
                    <tr key={customer.id}>
                      <td>
                        <div className={styles.customerName}>{getCustomerName(customer)}</div>
                        <div className={styles.customerId}>ID: AK-{String(customer.customerNumber).padStart(6, '0')}</div>
                        <div className={styles.customerEmail}>{customer.email}</div>
                      </td>
                      <td>{customer.phone || '—'}</td>
                      <td><CustomerTierBadge tier={customer.crmStatus} /></td>
                      <td className={styles.spent}>{formatMoney(customer.totalSpent)}</td>
                      <td><span className={`${styles.status} ${statusClasses[customer.status] ?? ''}`}>{statusLabels[customer.status] ?? customer.status}</span></td>
                      <td>{customer.purchasedOrderCount} / {customer.orderCount}</td>
                      <td className={styles.date}>{formatDate(customer.createdAt)}</td>
                      <td className={styles.date}>{formatDate(customer.lastLoginAt)}</td>
                      <td>
                        <button className={styles.detailsButton} type="button" onClick={() => setSelectedCustomerId(customer.id)}>
                          <Eye size={16} aria-hidden="true" /> Подробнее
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={styles.pagination}>
              <span>Страница {customers.data.pagination.page} из {totalPages}</span>
              <div className={styles.paginationButtons}>
                <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1 || customers.isFetching}>Назад</button>
                <button type="button" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page >= totalPages || customers.isFetching}>Дальше</button>
              </div>
            </div>
          </>
        )}
      </section>
      <CustomerDetailModal customerId={selectedCustomerId} onClose={() => setSelectedCustomerId(null)} />
    </div>
  );
}
