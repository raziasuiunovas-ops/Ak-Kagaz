import { FormEvent, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Package, RefreshCw, Search } from 'lucide-react';
import { StatCard } from '@/components/StatCard';
import { apiClient } from '@/services/api';
import styles from './WarehousePage.module.css';

interface InventoryItem {
  id: string;
  sku: string;
  slug: string;
  name: string;
  thumbnailUrl: string | null;
  quantity: number;
  reserved: number;
  available: number;
  minQuantity: number;
  warehouseNames: string[];
  availabilityStatus: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
}

interface InventoryResponse {
  data: InventoryItem[];
  pagination: { total: number; page: number; pageSize: number; totalPages: number };
  summary: {
    totalProducts: number;
    inStock: number;
    lowStock: number;
    outOfStock: number;
    totalQuantity: number;
    reservedQuantity: number;
    availableQuantity: number;
  };
}

const pageSize = 50;
const numberFormat = new Intl.NumberFormat('ru-KG');
const statusLabels: Record<InventoryItem['availabilityStatus'], string> = {
  IN_STOCK: 'В наличии',
  LOW_STOCK: 'Заканчивается',
  OUT_OF_STOCK: 'Нет в наличии',
};

export function WarehousePage() {
  const [page, setPage] = useState(1);
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');

  const inventory = useQuery({
    queryKey: ['admin', 'warehouse-inventory', page, search],
    queryFn: () => apiClient.get<InventoryResponse>('/warehouse/admin/inventory', {
      params: { page, pageSize, ...(search ? { search } : {}) },
    }),
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });

  const applySearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchDraft.trim());
  };

  const totalPages = Math.max(inventory.data?.pagination.totalPages ?? 1, 1);
  const summary = inventory.data?.summary;

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Склад</h1>
          <p className={styles.subtitle}>
            Остатки по активным товарам. Данные обновляются автоматически каждые 15 секунд.
          </p>
        </div>
        <button
          className={styles.refreshButton}
          type="button"
          onClick={() => void inventory.refetch()}
          disabled={inventory.isFetching}
        >
          <RefreshCw size={17} className={inventory.isFetching ? styles.spinning : undefined} />
          Обновить
        </button>
      </div>

      <div className={styles.statsGrid}>
        <StatCard title="Товаров на складе" value={summary?.totalProducts ?? (inventory.isError ? '—' : '…')} icon="warehouse" color="blue" />
        <StatCard title="В наличии" value={summary?.inStock ?? (inventory.isError ? '—' : '…')} icon="check_circle" color="green" subtitle={summary ? `${numberFormat.format(summary.availableQuantity)} шт. доступно` : undefined} />
        <StatCard title="Заканчивается" value={summary?.lowStock ?? (inventory.isError ? '—' : '…')} icon="warning" color="orange" />
        <StatCard title="Нет в наличии" value={summary?.outOfStock ?? (inventory.isError ? '—' : '…')} icon="cancel" color="orange" />
      </div>

      {inventory.error && (
        <div className={styles.error} role="alert">
          Не удалось загрузить остатки. <button type="button" onClick={() => void inventory.refetch()}>Повторить</button>
        </div>
      )}

      <section className={styles.content} aria-labelledby="warehouse-inventory-title">
        <div className={styles.sectionHeader}>
          <div>
            <h2 className={styles.sectionTitle} id="warehouse-inventory-title">Остатки товаров</h2>
            {inventory.data && (
              <p className={styles.summaryLine}>
                Всего: {numberFormat.format(inventory.data.summary.totalQuantity)} шт.
                {' · '}Зарезервировано: {numberFormat.format(inventory.data.summary.reservedQuantity)} шт.
                {' · '}Доступно: {numberFormat.format(inventory.data.summary.availableQuantity)} шт.
              </p>
            )}
          </div>
          <form className={styles.searchForm} onSubmit={applySearch} role="search">
            <label className={styles.visuallyHidden} htmlFor="warehouse-search">Поиск товара</label>
            <input
              id="warehouse-search"
              className={styles.searchInput}
              type="search"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              placeholder="Название или артикул"
            />
            <button className={styles.searchButton} type="submit" aria-label="Найти товар"><Search size={18} /></button>
          </form>
        </div>

        {inventory.isLoading ? (
          <div className={styles.state}>Загружаю складские остатки…</div>
        ) : inventory.error ? (
          <div className={styles.state} role="alert">
            <p>Не удалось получить список товаров со склада.</p>
            <button className={styles.retryButton} type="button" onClick={() => void inventory.refetch()}>Попробовать ещё раз</button>
          </div>
        ) : !inventory.data?.data.length ? (
          <div className={styles.state}>
            {search ? 'Товары по вашему запросу не найдены.' : 'Активных товаров пока нет.'}
          </div>
        ) : (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Товар</th>
                    <th>Место хранения</th>
                    <th>Доступно</th>
                    <th>Зарезервировано</th>
                    <th>Минимум</th>
                    <th>Состояние</th>
                  </tr>
                </thead>
                <tbody>
                  {inventory.data.data.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className={styles.productCell}>
                          <div className={styles.thumbnail}>
                            {item.thumbnailUrl
                              ? <img src={item.thumbnailUrl} alt="" loading="lazy" />
                              : <Package size={21} aria-hidden="true" />}
                          </div>
                          <div className={styles.productInfo}>
                            <strong>{item.name}</strong>
                            <span>{item.sku}</span>
                          </div>
                        </div>
                      </td>
                      <td>{item.warehouseNames.join(', ') || 'Не назначен'}</td>
                      <td>
                        <strong className={styles.availableCount}>{numberFormat.format(item.available)} шт.</strong>
                        <span className={styles.quantityHint}>из {numberFormat.format(item.quantity)}</span>
                      </td>
                      <td>{numberFormat.format(item.reserved)} шт.</td>
                      <td>{numberFormat.format(item.minQuantity)} шт.</td>
                      <td><span className={`${styles.status} ${styles[item.availabilityStatus]}`}>{statusLabels[item.availabilityStatus]}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={styles.pagination}>
              <span>Показано {inventory.data.data.length} из {inventory.data.pagination.total} товаров · страница {inventory.data.pagination.page} из {totalPages}</span>
              <div className={styles.paginationButtons}>
                <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1 || inventory.isFetching}>Назад</button>
                <button type="button" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page >= totalPages || inventory.isFetching}>Дальше</button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
