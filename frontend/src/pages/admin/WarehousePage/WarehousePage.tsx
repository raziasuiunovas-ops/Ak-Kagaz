import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Package, Plus, RefreshCw, Search, X } from 'lucide-react';
import { StatCard } from '@/components/StatCard';
import { apiClient } from '@/services/api';
import { useCurrentUser } from '@/hooks';
import styles from './WarehousePage.module.css';
import { SupplierManagement } from './SupplierManagement';

interface StockLocation {
  warehouseId: string;
  warehouseName: string;
  quantity: number;
  reserved: number;
  available: number;
}

interface SupplierOfferSummary {
  id: string;
  supplierId: string;
  supplierName: string;
  warehouseLocation: string | null;
  availableQuantity: number | null;
  purchasePrice: number;
  currency: string;
  lastVerifiedAt: string;
}

interface WarehouseOption {
  id: string;
  name: string;
}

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
  stockLocations: StockLocation[];
  supplierOffers: SupplierOfferSummary[];
  availabilityStatus: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
}

interface InventoryResponse {
  data: InventoryItem[];
  warehouses: WarehouseOption[];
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
  const queryClient = useQueryClient();
  const { data: currentUser } = useCurrentUser();
  const [page, setPage] = useState(1);
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [warehouseId, setWarehouseId] = useState('');
  const [operation, setOperation] = useState<'RECEIPT' | 'SALE'>('RECEIPT');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');
  const [activeView, setActiveView] = useState<'inventory' | 'suppliers'>('inventory');

  const roleNames = (currentUser as { userRoles?: Array<{ role: { name: string } }> } | undefined)
    ?.userRoles?.map((entry) => entry.role.name) ?? [];
  const canAdjustStock = roleNames.some((role) => ['SUPER_ADMIN', 'ADMIN', 'WAREHOUSE'].includes(role));
  const canManageSuppliers = roleNames.some((role) => ['SUPER_ADMIN', 'ADMIN', 'MANAGER'].includes(role));
  const canReceiveFromSuppliers = roleNames.some((role) => ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'WAREHOUSE'].includes(role));

  const inventory = useQuery({
    queryKey: ['admin', 'warehouse-inventory', page, search],
    queryFn: () => apiClient.get<InventoryResponse>('/warehouse/admin/inventory', {
      params: { page, pageSize, ...(search ? { search } : {}) },
    }),
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });

  const adjustStock = useMutation({
    mutationFn: () => apiClient.post('/warehouse/adjust', {
      productId: editingItem!.id,
      warehouseId,
      quantity: Number(quantity),
      type: operation,
      reason: reason.trim(),
    }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'warehouse-inventory'] });
      setEditingItem(null);
      setReason('');
      setQuantity('1');
    },
  });

  const applySearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchDraft.trim());
  };

  const totalPages = Math.max(inventory.data?.pagination.totalPages ?? 1, 1);
  const summary = inventory.data?.summary;
  const selectedLocation = editingItem?.stockLocations.find((location) => location.warehouseId === warehouseId);
  const availableAtLocation = selectedLocation?.available ?? 0;

  const openStockEditor = (item: InventoryItem) => {
    setEditingItem(item);
    setWarehouseId(item.stockLocations[0]?.warehouseId ?? inventory.data?.warehouses[0]?.id ?? '');
    setOperation('RECEIPT');
    setQuantity('1');
    setReason('');
    adjustStock.reset();
  };

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Склад</h1>
          <p className={styles.subtitle}>
            Остатки товаров, поставщики и поступления на склад.
          </p>
        </div>
        {activeView === 'inventory' && <button
          className={styles.refreshButton}
          type="button"
          onClick={() => void inventory.refetch()}
          disabled={inventory.isFetching}
        >
          <RefreshCw size={17} className={inventory.isFetching ? styles.spinning : undefined} />
          Обновить
        </button>}
      </div>

      <div className={styles.supplierTabs} role="tablist" aria-label="Разделы склада">
        <button type="button" role="tab" aria-selected={activeView === 'inventory'} className={activeView === 'inventory' ? styles.supplierTabActive : styles.supplierTab} onClick={() => setActiveView('inventory')}>Остатки товаров</button>
        <button type="button" role="tab" aria-selected={activeView === 'suppliers'} className={activeView === 'suppliers' ? styles.supplierTabActive : styles.supplierTab} onClick={() => setActiveView('suppliers')}>Поставщики и поступления</button>
      </div>

      {activeView === 'inventory' && <>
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
                    <th>Поставщики</th>
                    <th>Состояние</th>
                    {canAdjustStock && <th>Действие</th>}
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
                      <td>
                        {item.supplierOffers.length ? (
                          <details className={styles.inventorySupplierDetails}>
                            <summary>{item.supplierOffers.length} {item.supplierOffers.length === 1 ? 'поставщик' : 'поставщика'}</summary>
                            <div className={styles.inventorySupplierList}>
                              {item.supplierOffers.map((offer) => <div key={offer.id}><strong>{offer.supplierName}</strong><span>{new Intl.NumberFormat('ru-KG', { maximumFractionDigits: 2 }).format(offer.purchasePrice)} {offer.currency} · {offer.availableQuantity == null ? 'остаток не указан' : `${offer.availableQuantity} шт. у поставщика`}</span>{offer.warehouseLocation && <small>{offer.warehouseLocation}</small>}</div>)}
                            </div>
                          </details>
                        ) : <span className={styles.quantityHint}>Нет предложений</span>}
                      </td>
                      <td><span className={`${styles.status} ${styles[item.availabilityStatus]}`}>{statusLabels[item.availabilityStatus]}</span></td>
                      {canAdjustStock && (
                        <td>
                          <button className={styles.adjustButton} type="button" onClick={() => openStockEditor(item)}>
                            <Plus size={16} aria-hidden="true" /> Изменить
                          </button>
                        </td>
                      )}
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
      </>}

      {activeView === 'suppliers' && <SupplierManagement
        warehouses={inventory.data?.warehouses ?? []}
        canManage={canManageSuppliers}
        canReceive={canReceiveFromSuppliers}
      />}

      {editingItem && (
        <div className={styles.dialogBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget && !adjustStock.isPending) setEditingItem(null); }}>
          <section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="stock-dialog-title">
            <div className={styles.dialogHeader}>
              <div>
                <h2 id="stock-dialog-title">Изменить остаток</h2>
                <p>{editingItem.name} · {editingItem.sku}</p>
              </div>
              <button className={styles.closeButton} type="button" aria-label="Закрыть" onClick={() => setEditingItem(null)} disabled={adjustStock.isPending}><X size={20} /></button>
            </div>

            {inventory.data?.warehouses.length ? (
              <form onSubmit={(event) => { event.preventDefault(); adjustStock.mutate(); }}>
                <label className={styles.field}>
                  <span>Склад</span>
                  <select value={warehouseId} onChange={(event) => setWarehouseId(event.target.value)} required>
                    {inventory.data.warehouses.map((warehouse) => <option value={warehouse.id} key={warehouse.id}>{warehouse.name}</option>)}
                  </select>
                </label>

                <div className={styles.locationSummary}>
                  Текущий остаток: <strong>{selectedLocation?.quantity ?? 0} шт.</strong>
                  <span> · Зарезервировано: {selectedLocation?.reserved ?? 0} · Доступно: {availableAtLocation}</span>
                </div>

                <label className={styles.field}>
                  <span>Действие</span>
                  <select value={operation} onChange={(event) => setOperation(event.target.value as 'RECEIPT' | 'SALE')}>
                    <option value="RECEIPT">Приход — товар поступил</option>
                    <option value="SALE">Списание — уменьшить остаток</option>
                  </select>
                </label>

                <label className={styles.field}>
                  <span>Количество</span>
                  <input type="number" min="1" step="1" required value={quantity} onChange={(event) => setQuantity(event.target.value)} />
                </label>

                <label className={styles.field}>
                  <span>Причина</span>
                  <input maxLength={200} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Например: поступление товара" />
                </label>

                {operation === 'SALE' && Number(quantity) > availableAtLocation && (
                  <p className={styles.error} role="alert">Доступно на этом складе: {availableAtLocation} шт.</p>
                )}
                {adjustStock.error && <p className={styles.error} role="alert">{adjustStock.error.message}</p>}

                <div className={styles.dialogActions}>
                  <button className={styles.cancelButton} type="button" onClick={() => setEditingItem(null)} disabled={adjustStock.isPending}>Закрыть</button>
                  <button className={styles.saveButton} type="submit" disabled={
                    adjustStock.isPending || !warehouseId || !Number.isInteger(Number(quantity)) || Number(quantity) < 1 ||
                    (operation === 'SALE' && Number(quantity) > availableAtLocation)
                  }>
                    {adjustStock.isPending ? 'Сохранение…' : 'Сохранить'}
                  </button>
                </div>
              </form>
            ) : (
              <div className={styles.emptyWarehouses}>
                <p>Нет активных складов.</p>
                <button className={styles.cancelButton} type="button" onClick={() => setEditingItem(null)}>Закрыть</button>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
