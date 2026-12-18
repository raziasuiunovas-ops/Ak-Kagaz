import { FormEvent, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw, Search } from 'lucide-react';
import { Select } from '@/components/Select';
import { StatCard } from '@/components/StatCard';
import { apiClient } from '@/services/api';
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
}

interface CustomersResponse {
  data: CustomerRecord[];
  pagination: { total: number; page: number; pageSize: number; totalPages: number };
}

const pageSize = 20;
const dateFormat = new Intl.DateTimeFormat('ru-KG', {
  dateStyle: 'medium',
  timeZone: 'Asia/Bishkek',
});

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

  const summary = useQuery({
    queryKey: ['admin', 'customer-summary'],
    queryFn: () => apiClient.get<CustomerSummary>('/users/admin/customer-summary'),
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });

  const customers = useQuery({
    queryKey: ['admin', 'customers', page, search, status],
    queryFn: () => apiClient.get<CustomersResponse>('/users/admin/customers', {
      params: {
        page,
        pageSize,
        ...(search ? { search } : {}),
        ...(status ? { status } : {}),
      },
    }),
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });

  const refresh = () => {
    void Promise.all([summary.refetch(), customers.refetch()]);
  };

  const applySearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchDraft.trim());
  };

  const totalPages = Math.max(customers.data?.pagination.totalPages ?? 1, 1);
  const isRefreshing = summary.isFetching || customers.isFetching;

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
                placeholder="Имя, телефон или email"
              />
              <button className={styles.searchButton} type="submit" aria-label="Найти покупателей"><Search size={18} /></button>
            </form>
            <div className={styles.filterLabel}>
              <span>Статус</span>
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
            {search || status ? 'Покупатели по выбранным условиям не найдены.' : 'Зарегистрированных покупателей пока нет. Новые появятся здесь автоматически.'}
          </div>
        ) : (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Покупатель</th>
                    <th>Телефон</th>
                    <th>Статус</th>
                    <th>Заказов</th>
                    <th>Регистрация</th>
                    <th>Последний вход</th>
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
                      <td><span className={`${styles.status} ${statusClasses[customer.status] ?? ''}`}>{statusLabels[customer.status] ?? customer.status}</span></td>
                      <td>{customer.orderCount}</td>
                      <td className={styles.date}>{formatDate(customer.createdAt)}</td>
                      <td className={styles.date}>{formatDate(customer.lastLoginAt)}</td>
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
    </div>
  );
}
