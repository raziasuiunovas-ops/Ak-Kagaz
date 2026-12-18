import { FormEvent, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronDown, ChevronUp, Pencil, Plus, RotateCcw, Search, Truck, X } from 'lucide-react';
import { apiClient } from '@/services/api';
import styles from './WarehousePage.module.css';

type SupplierStatus = 'DRAFT' | 'ACTIVE' | 'INACTIVE';
type Supplier = {
  id: string;
  name: string;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  address: string | null;
  notes: string | null;
  status: SupplierStatus;
  _count: { offers: number; receipts: number };
};
type ProductOption = {
  id: string;
  sku: string;
  slug: string;
  status: string;
  thumbnailUrl: string | null;
  translations: Array<{ locale: string; name: string }>;
};
type SupplierOffer = {
  id: string;
  supplierSku: string | null;
  warehouseLocation: string | null;
  availableQuantity: number | null;
  purchasePrice: number | string;
  currency: string;
  minOrderQuantity: number;
  leadTimeDays: number | null;
  lastVerifiedAt: string;
  isActive: boolean;
  product: ProductOption;
};
type WarehouseOption = { id: string; name: string };
type Receipt = {
  id: string;
  receiptNumber: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  totalItems: number;
  notes: string | null;
  createdAt: string;
  supplier: { id: string; name: string } | null;
  warehouse: { id: string; name: string };
  items: Array<{
    id: string;
    receivedQuantity: number;
    purchasePrice: number | string | null;
    currency: string;
    product: { sku: string; translations: Array<{ name: string }> };
  }>;
};

type SupplierDraft = {
  name: string;
  contactName: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  notes: string;
};
type OfferDraft = {
  productId: string;
  supplierSku: string;
  warehouseLocation: string;
  availableQuantity: string;
  purchasePrice: string;
  currency: string;
  minOrderQuantity: string;
  leadTimeDays: string;
};

const emptySupplier: SupplierDraft = {
  name: '', contactName: '', phone: '', email: '', city: '', address: '', notes: '',
};
const emptyOffer: OfferDraft = {
  productId: '', supplierSku: '', warehouseLocation: '', availableQuantity: '',
  purchasePrice: '', currency: 'KGS', minOrderQuantity: '1', leadTimeDays: '',
};
const money = (value: number | string | null | undefined, currency = 'KGS') =>
  value == null ? '—' : `${new Intl.NumberFormat('ru-KG', { maximumFractionDigits: 2 }).format(Number(value))} ${currency}`;
const productName = (product: ProductOption) =>
  product.translations.find((translation) => translation.locale === 'ru')?.name
  ?? product.translations[0]?.name
  ?? product.slug;
const dateLabel = (value: string) => new Intl.DateTimeFormat('ru-KG', { dateStyle: 'medium' }).format(new Date(value));
const offerPayload = (draft: OfferDraft) => ({
  productId: draft.productId,
  supplierSku: draft.supplierSku.trim() || null,
  warehouseLocation: draft.warehouseLocation.trim() || null,
  availableQuantity: draft.availableQuantity.trim() === '' ? null : Number(draft.availableQuantity),
  purchasePrice: Number(draft.purchasePrice),
  currency: draft.currency,
  minOrderQuantity: Number(draft.minOrderQuantity),
  leadTimeDays: draft.leadTimeDays.trim() === '' ? null : Number(draft.leadTimeDays),
});

function OfferFields({ draft, onChange }: { draft: OfferDraft; onChange: (field: keyof OfferDraft, value: string) => void }) {
  return <>
    <div className={styles.formGrid}>
      <label className={styles.field}><span>Закупочная цена *</span><input type="number" min="0" step="0.01" required value={draft.purchasePrice} onChange={(event) => onChange('purchasePrice', event.target.value)} /></label>
      <label className={styles.field}><span>Валюта</span><select value={draft.currency} onChange={(event) => onChange('currency', event.target.value)}><option value="KGS">KGS · сом</option><option value="CNY">CNY · юань</option><option value="USD">USD · доллар</option></select></label>
    </div>
    <div className={styles.formGrid}>
      <label className={styles.field}><span>Остаток у поставщика</span><input type="number" min="0" step="1" placeholder="Неизвестно" value={draft.availableQuantity} onChange={(event) => onChange('availableQuantity', event.target.value)} /></label>
      <label className={styles.field}><span>Минимальный заказ, шт.</span><input type="number" min="1" step="1" required value={draft.minOrderQuantity} onChange={(event) => onChange('minOrderQuantity', event.target.value)} /></label>
    </div>
    <div className={styles.formGrid}>
      <label className={styles.field}><span>Склад / город поставщика</span><input maxLength={160} value={draft.warehouseLocation} onChange={(event) => onChange('warehouseLocation', event.target.value)} /></label>
      <label className={styles.field}><span>Срок поставки, дней</span><input type="number" min="0" step="1" value={draft.leadTimeDays} onChange={(event) => onChange('leadTimeDays', event.target.value)} /></label>
    </div>
    <label className={styles.field}><span>Артикул поставщика</span><input maxLength={100} value={draft.supplierSku} onChange={(event) => onChange('supplierSku', event.target.value)} /></label>
  </>;
}

export function SupplierManagement({
  warehouses,
  canManage,
  canReceive,
}: {
  warehouses: WarehouseOption[];
  canManage: boolean;
  canReceive: boolean;
}) {
  const queryClient = useQueryClient();
  const [view, setView] = useState<'suppliers' | 'receipts'>('suppliers');
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(null);
  const [supplierDialog, setSupplierDialog] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [supplierDraft, setSupplierDraft] = useState<SupplierDraft>(emptySupplier);
  const [offerDialog, setOfferDialog] = useState(false);
  const [editingOffer, setEditingOffer] = useState<SupplierOffer | null>(null);
  const [offerDraft, setOfferDraft] = useState<OfferDraft>(emptyOffer);
  const [bulkOffers, setBulkOffers] = useState<Array<{ product: ProductOption; draft: OfferDraft }>>([]);
  const [productSearchDraft, setProductSearchDraft] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [receiveOffer, setReceiveOffer] = useState<SupplierOffer | null>(null);
  const [receiveDraft, setReceiveDraft] = useState({ warehouseId: '', quantity: '1', purchasePrice: '', currency: 'KGS', notes: '' });
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => setProductSearch(productSearchDraft.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [productSearchDraft]);

  const suppliers = useQuery({
    queryKey: ['admin', 'suppliers'],
    queryFn: () => apiClient.get<Supplier[]>('/warehouse/admin/suppliers'),
  });
  const offers = useQuery({
    queryKey: ['admin', 'supplier-offers', selectedSupplierId],
    queryFn: () => apiClient.get<SupplierOffer[]>(`/warehouse/admin/suppliers/${selectedSupplierId}/offers`),
    enabled: Boolean(selectedSupplierId),
  });
  const products = useQuery({
    queryKey: ['admin', 'supplier-product-search', productSearch],
    queryFn: () => apiClient.get<{ data: ProductOption[] }>('/warehouse/admin/products', {
      params: productSearch ? { search: productSearch } : {},
    }),
    enabled: offerDialog && !editingOffer,
  });
  const receipts = useQuery({
    queryKey: ['admin', 'supplier-receipts'],
    queryFn: () => apiClient.get<Receipt[]>('/warehouse/admin/receipts'),
    enabled: view === 'receipts',
  });

  const refreshSupplierData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin', 'suppliers'] }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'supplier-offers'] }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'supplier-receipts'] }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'warehouse-inventory'] }),
    ]);
  };

  const saveSupplier = useMutation({
    mutationFn: () => {
      const payload = {
        name: supplierDraft.name.trim(),
        contactName: supplierDraft.contactName.trim() || null,
        phone: supplierDraft.phone.trim() || null,
        email: supplierDraft.email.trim() || null,
        city: supplierDraft.city.trim() || null,
        address: supplierDraft.address.trim() || null,
        notes: supplierDraft.notes.trim() || null,
      };
      return editingSupplier
        ? apiClient.patch(`/warehouse/admin/suppliers/${editingSupplier.id}`, payload)
        : apiClient.post('/warehouse/admin/suppliers', payload);
    },
    onSuccess: async () => {
      await refreshSupplierData();
      setSupplierDialog(false);
      setEditingSupplier(null);
      setSupplierDraft(emptySupplier);
      setFeedback(editingSupplier ? 'Данные поставщика сохранены.' : 'Поставщик добавлен как черновик.');
    },
  });

  const changeStatus = useMutation({
    mutationFn: ({ supplierId, status }: { supplierId: string; status: SupplierStatus }) =>
      apiClient.patch(`/warehouse/admin/suppliers/${supplierId}/status`, { status }),
    onSuccess: async (_, variables) => {
      await refreshSupplierData();
      setFeedback(variables.status === 'ACTIVE' ? 'Поставщик одобрен.' : 'Одобрение поставщика отменено. Его предложения сохранены.');
    },
  });

  const saveOffer = useMutation({
    mutationFn: () => {
      if (editingOffer) {
        const { productId: _productId, ...payload } = offerPayload(offerDraft);
        return apiClient.patch(`/warehouse/admin/offers/${editingOffer.id}`, payload);
      }
      return apiClient.post(`/warehouse/admin/suppliers/${selectedSupplierId}/offers/bulk`, {
        offers: bulkOffers.map(({ draft }) => offerPayload(draft)),
      });
    },
    onSuccess: async () => {
      await refreshSupplierData();
      setOfferDialog(false);
      setEditingOffer(null);
      setOfferDraft(emptyOffer);
      setBulkOffers([]);
      setFeedback('Предложения поставщика сохранены.');
    },
  });

  const toggleOffer = useMutation({
    mutationFn: ({ offerId, isActive }: { offerId: string; isActive: boolean }) =>
      apiClient.patch(`/warehouse/admin/offers/${offerId}`, { isActive }),
    onSuccess: async (_, variables) => {
      await refreshSupplierData();
      setFeedback(variables.isActive ? 'Предложение включено.' : 'Предложение отключено, история сохранена.');
    },
  });

  const receiveStock = useMutation({
    mutationFn: () => apiClient.post(`/warehouse/admin/suppliers/${selectedSupplierId}/receipts`, {
      warehouseId: receiveDraft.warehouseId,
      notes: receiveDraft.notes.trim() || undefined,
      items: [{
        offerId: receiveOffer!.id,
        quantity: Number(receiveDraft.quantity),
        purchasePrice: Number(receiveDraft.purchasePrice),
        currency: receiveDraft.currency,
      }],
    }),
    onSuccess: async () => {
      await refreshSupplierData();
      setReceiveOffer(null);
      setFeedback('Приход записан, остаток на нашем складе увеличен.');
    },
  });

  const reverseReceipt = useMutation({
    mutationFn: (receiptId: string) => apiClient.post(`/warehouse/admin/receipts/${receiptId}/reverse`),
    onSuccess: async () => {
      await refreshSupplierData();
      setFeedback('Приход отменён, изменение записано в истории.');
    },
  });

  const openCreateSupplier = () => {
    setEditingSupplier(null);
    setSupplierDraft(emptySupplier);
    saveSupplier.reset();
    setSupplierDialog(true);
  };

  const openEditSupplier = (supplier: Supplier) => {
    setEditingSupplier(supplier);
    setSupplierDraft({
      name: supplier.name,
      contactName: supplier.contactName ?? '',
      phone: supplier.phone ?? '',
      email: supplier.email ?? '',
      city: supplier.city ?? '',
      address: supplier.address ?? '',
      notes: supplier.notes ?? '',
    });
    saveSupplier.reset();
    setSupplierDialog(true);
  };

  const openCreateOffer = () => {
    setEditingOffer(null);
    setOfferDraft(emptyOffer);
    setBulkOffers([]);
    setProductSearchDraft('');
    setProductSearch('');
    saveOffer.reset();
    setOfferDialog(true);
  };

  const openEditOffer = (offer: SupplierOffer) => {
    setEditingOffer(offer);
    setOfferDraft({
      productId: offer.product.id,
      supplierSku: offer.supplierSku ?? '',
      warehouseLocation: offer.warehouseLocation ?? '',
      availableQuantity: offer.availableQuantity == null ? '' : String(offer.availableQuantity),
      purchasePrice: String(offer.purchasePrice),
      currency: offer.currency,
      minOrderQuantity: String(offer.minOrderQuantity),
      leadTimeDays: offer.leadTimeDays == null ? '' : String(offer.leadTimeDays),
    });
    saveOffer.reset();
    setOfferDialog(true);
  };

  const toggleBulkProduct = (product: ProductOption) => {
    setBulkOffers((current) => current.some((entry) => entry.product.id === product.id)
      ? current.filter((entry) => entry.product.id !== product.id)
      : [...current, { product, draft: { ...emptyOffer, productId: product.id } }]);
  };

  const openReceive = (offer: SupplierOffer) => {
    setReceiveOffer(offer);
    setReceiveDraft({
      warehouseId: warehouses[0]?.id ?? '',
      quantity: '1',
      purchasePrice: String(offer.purchasePrice),
      currency: offer.currency,
      notes: '',
    });
    receiveStock.reset();
  };

  const selectedSupplier = suppliers.data?.find((supplier) => supplier.id === selectedSupplierId);

  const submitSupplier = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    saveSupplier.mutate();
  };
  const submitOffer = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    saveOffer.mutate();
  };
  const submitReceive = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    receiveStock.mutate();
  };

  return (
    <section className={styles.content} aria-labelledby="supplier-section-title">
      <div className={styles.supplierTabs} role="tablist" aria-label="Управление поставщиками и поступлениями">
        <button type="button" role="tab" aria-selected={view === 'suppliers'} className={view === 'suppliers' ? styles.supplierTabActive : styles.supplierTab} onClick={() => setView('suppliers')}>Поставщики</button>
        <button type="button" role="tab" aria-selected={view === 'receipts'} className={view === 'receipts' ? styles.supplierTabActive : styles.supplierTab} onClick={() => setView('receipts')}>История поступлений</button>
      </div>

      {feedback && <div className={styles.successMessage} role="status">{feedback}<button type="button" onClick={() => setFeedback('')} aria-label="Закрыть сообщение"><X size={15} /></button></div>}
      {changeStatus.error && <p className={styles.error} role="alert">{changeStatus.error.message}</p>}
      {toggleOffer.error && <p className={styles.error} role="alert">{toggleOffer.error.message}</p>}

      {view === 'suppliers' ? (
        <>
          <div className={styles.sectionHeader}>
            <div>
              <h2 className={styles.sectionTitle} id="supplier-section-title">Поставщики</h2>
              <p className={styles.summaryLine}>Их цены и заявленные остатки видны только в админке. Одобрение не меняет остатки нашего склада.</p>
            </div>
            {canManage && <button className={styles.primaryButton} type="button" onClick={openCreateSupplier}><Plus size={17} /> Добавить поставщика</button>}
          </div>

          {suppliers.isLoading ? <div className={styles.state}>Загружаю поставщиков…</div> : suppliers.error ? (
            <div className={styles.state} role="alert">Не удалось загрузить поставщиков. <button className={styles.retryButton} type="button" onClick={() => void suppliers.refetch()}>Повторить</button></div>
          ) : !suppliers.data?.length ? (
            <div className={styles.emptyState}><Truck size={27} /><strong>Поставщиков пока нет</strong><span>Добавьте карточку поставщика, затем внесите товары из его прайса.</span>{canManage && <button className={styles.primaryButton} type="button" onClick={openCreateSupplier}><Plus size={17} /> Добавить поставщика</button>}</div>
          ) : (
            <div className={styles.supplierList}>
              {suppliers.data.map((supplier) => {
                const expanded = selectedSupplierId === supplier.id;
                const approved = supplier.status === 'ACTIVE';
                return (
                  <article className={styles.supplierCard} key={supplier.id}>
                    <div className={styles.supplierCardHeader}>
                      <div className={styles.supplierIdentity}>
                        <div className={styles.supplierIcon}><Truck size={21} /></div>
                        <div className={styles.supplierTitleBlock}>
                          <div className={styles.supplierTitleRow}><h3>{supplier.name}</h3><span className={`${styles.supplierStatus} ${approved ? styles.supplierStatusActive : styles.supplierStatusDraft}`}>{approved ? 'Одобрен' : supplier.status === 'INACTIVE' ? 'Отключён' : 'Черновик'}</span></div>
                          <p>{[supplier.contactName, supplier.phone, supplier.city].filter(Boolean).join(' · ') || 'Контактные данные не заполнены'}</p>
                          <span>{supplier._count.offers} предложений · {supplier._count.receipts} поступлений</span>
                        </div>
                      </div>
                      <div className={styles.supplierActions}>
                        {canManage && <button className={styles.iconAction} type="button" onClick={() => openEditSupplier(supplier)} title="Изменить поставщика" aria-label={`Изменить ${supplier.name}`}><Pencil size={17} /></button>}
                        <button className={styles.secondaryButton} type="button" aria-expanded={expanded} onClick={() => setSelectedSupplierId(expanded ? null : supplier.id)}>{expanded ? 'Скрыть товары' : 'Товары'} {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</button>
                        {canManage && <button className={approved ? styles.cancelApprovalButton : styles.approveButton} type="button" disabled={changeStatus.isPending} onClick={() => changeStatus.mutate({ supplierId: supplier.id, status: approved ? 'DRAFT' : 'ACTIVE' })}>{approved ? 'Отменить одобрение' : <><Check size={16} /> Одобрить</>}</button>}
                      </div>
                    </div>

                    {expanded && (
                      <div className={styles.offerPanel}>
                        <div className={styles.offerPanelHeader}>
                          <div><h4>Товары поставщика</h4><p>Количество здесь — заявленный остаток поставщика, не наш склад.</p></div>
                          {canManage && supplier.status !== 'INACTIVE' && <button className={styles.primaryButton} type="button" onClick={openCreateOffer}><Plus size={17} /> Добавить товары</button>}
                        </div>
                        {offers.isLoading ? <div className={styles.state}>Загружаю предложения…</div> : offers.error ? <div className={styles.state} role="alert">Не удалось загрузить предложения. <button className={styles.retryButton} type="button" onClick={() => void offers.refetch()}>Повторить</button></div> : !offers.data?.length ? (
                          <div className={styles.offerEmpty}>У поставщика пока нет товаров. Выберите их из каталога через поиск.</div>
                        ) : (
                          <div className={styles.offerList}>
                            {offers.data.map((offer) => (
                              <div className={`${styles.offerRow} ${!offer.isActive ? styles.offerInactive : ''}`} key={offer.id}>
                                <div className={styles.offerProduct}>
                                  <div className={styles.offerThumb}>{offer.product.thumbnailUrl ? <img src={offer.product.thumbnailUrl} alt="" loading="lazy" /> : <Truck size={18} />}</div>
                                  <div><strong>{productName(offer.product)}</strong><span>{offer.product.sku}{offer.supplierSku ? ` · арт. ${offer.supplierSku}` : ''}</span></div>
                                </div>
                                <div className={styles.offerMetric}><span>Цена закупки</span><strong>{money(offer.purchasePrice, offer.currency)}</strong></div>
                                <div className={styles.offerMetric}><span>У поставщика</span><strong>{offer.availableQuantity == null ? 'Не указано' : `${offer.availableQuantity} шт.`}</strong></div>
                                <div className={styles.offerMetric}><span>Где / срок</span><strong>{[offer.warehouseLocation, offer.leadTimeDays == null ? null : `${offer.leadTimeDays} дн.`].filter(Boolean).join(' · ') || '—'}</strong><small>Обновлено {dateLabel(offer.lastVerifiedAt)}</small></div>
                                <div className={styles.offerActions}>
                                  {canManage && <button className={styles.iconAction} type="button" onClick={() => openEditOffer(offer)} title="Изменить предложение" aria-label={`Изменить ${productName(offer.product)}`}><Pencil size={16} /></button>}
                                  {canManage && <button className={styles.textAction} type="button" onClick={() => toggleOffer.mutate({ offerId: offer.id, isActive: !offer.isActive })}>{offer.isActive ? 'Отключить' : 'Включить'}</button>}
                                  {canReceive && approved && offer.isActive && <button className={styles.receiveButton} type="button" onClick={() => openReceive(offer)}>Принять</button>}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <>
          <div className={styles.sectionHeader}>
            <div><h2 className={styles.sectionTitle} id="supplier-section-title">История поступлений</h2><p className={styles.summaryLine}>Каждое подтверждённое поступление изменяет остаток и сохраняет поставщика и закупочную цену.</p></div>
            <button className={styles.refreshButton} type="button" onClick={() => void receipts.refetch()} disabled={receipts.isFetching}><RotateCcw size={16} /> Обновить</button>
          </div>
          {receipts.isLoading ? <div className={styles.state}>Загружаю поступления…</div> : receipts.error ? <div className={styles.state} role="alert">Не удалось загрузить историю. <button className={styles.retryButton} type="button" onClick={() => void receipts.refetch()}>Повторить</button></div> : !receipts.data?.length ? (
            <div className={styles.emptyState}><Truck size={26} /><strong>Поступлений пока нет</strong><span>Откройте одобренного поставщика и нажмите «Принять» у приехавшего товара.</span></div>
          ) : (
            <div className={styles.receiptList}>
              {receipts.data.map((receipt) => (
                <article className={styles.receiptCard} key={receipt.id}>
                  <div className={styles.receiptHeader}><div><strong>{receipt.receiptNumber}</strong><span>{receipt.supplier?.name ?? 'Поставщик удалён'} · {receipt.warehouse.name} · {dateLabel(receipt.createdAt)}</span></div><span className={`${styles.receiptStatus} ${receipt.status === 'APPROVED' ? styles.receiptStatusApproved : receipt.status === 'REJECTED' ? styles.receiptStatusRejected : styles.receiptStatusPending}`}>{receipt.status === 'APPROVED' ? 'Принято на склад' : receipt.status === 'REJECTED' ? 'Отменено' : 'Ожидает приёмки'}</span></div>
                  <div className={styles.receiptItems}>{receipt.items.map((item) => <div key={item.id}><span>{item.product.translations[0]?.name ?? item.product.sku} · {item.product.sku}</span><strong>{item.receivedQuantity} шт. · {money(item.purchasePrice, item.currency)}</strong></div>)}</div>
                  {receipt.notes && <p className={styles.receiptNotes}>{receipt.notes}</p>}
                  {receipt.status === 'APPROVED' && canManage && <button className={styles.reverseButton} type="button" disabled={reverseReceipt.isPending} onClick={() => { if (window.confirm('Отменить этот приход и вычесть его количество из остатка? История останется в системе.')) reverseReceipt.mutate(receipt.id); }}>Отменить приход</button>}
                </article>
              ))}
            </div>
          )}
          {reverseReceipt.error && <p className={styles.error} role="alert">{reverseReceipt.error.message}</p>}
        </>
      )}

      {supplierDialog && (
        <div className={styles.dialogBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget && !saveSupplier.isPending) setSupplierDialog(false); }}>
          <section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="supplier-dialog-title">
            <div className={styles.dialogHeader}><div><h2 id="supplier-dialog-title">{editingSupplier ? 'Данные поставщика' : 'Новый поставщик'}</h2><p>Поставщик не входит в сайт: карточкой управляет администратор.</p></div><button className={styles.closeButton} type="button" aria-label="Закрыть" onClick={() => setSupplierDialog(false)}><X size={20} /></button></div>
            <form onSubmit={submitSupplier}>
              <label className={styles.field}><span>Название компании *</span><input required maxLength={160} value={supplierDraft.name} onChange={(event) => setSupplierDraft({ ...supplierDraft, name: event.target.value })} /></label>
              <div className={styles.formGrid}><label className={styles.field}><span>Контактное лицо</span><input maxLength={160} value={supplierDraft.contactName} onChange={(event) => setSupplierDraft({ ...supplierDraft, contactName: event.target.value })} /></label><label className={styles.field}><span>Телефон / WhatsApp</span><input maxLength={40} value={supplierDraft.phone} onChange={(event) => setSupplierDraft({ ...supplierDraft, phone: event.target.value })} /></label></div>
              <div className={styles.formGrid}><label className={styles.field}><span>Email</span><input type="email" maxLength={180} value={supplierDraft.email} onChange={(event) => setSupplierDraft({ ...supplierDraft, email: event.target.value })} /></label><label className={styles.field}><span>Город</span><input maxLength={120} value={supplierDraft.city} onChange={(event) => setSupplierDraft({ ...supplierDraft, city: event.target.value })} /></label></div>
              <label className={styles.field}><span>Адрес или описание склада поставщика</span><input maxLength={240} value={supplierDraft.address} onChange={(event) => setSupplierDraft({ ...supplierDraft, address: event.target.value })} /></label>
              <label className={styles.field}><span>Заметка</span><textarea rows={3} maxLength={1000} value={supplierDraft.notes} onChange={(event) => setSupplierDraft({ ...supplierDraft, notes: event.target.value })} /></label>
              {saveSupplier.error && <p className={styles.error} role="alert">{saveSupplier.error.message}</p>}
              <div className={styles.dialogActions}><button className={styles.cancelButton} type="button" onClick={() => setSupplierDialog(false)}>Закрыть</button><button className={styles.saveButton} type="submit" disabled={saveSupplier.isPending}>{saveSupplier.isPending ? 'Сохранение…' : 'Сохранить'}</button></div>
            </form>
          </section>
        </div>
      )}

      {offerDialog && selectedSupplier && (
        <div className={styles.dialogBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget && !saveOffer.isPending) setOfferDialog(false); }}>
          <section className={`${styles.dialog} ${styles.dialogWide}`} role="dialog" aria-modal="true" aria-labelledby="offer-dialog-title">
            <div className={styles.dialogHeader}><div><h2 id="offer-dialog-title">{editingOffer ? 'Изменить предложение' : `Товары поставщика · ${selectedSupplier.name}`}</h2><p>Выбираются существующие товары; карточки в каталоге не дублируются.</p></div><button className={styles.closeButton} type="button" aria-label="Закрыть" onClick={() => setOfferDialog(false)}><X size={20} /></button></div>
            <form onSubmit={submitOffer}>
              {editingOffer ? (
                <OfferFields draft={offerDraft} onChange={(field, value) => setOfferDraft({ ...offerDraft, [field]: value })} />
              ) : (
                <>
                  <label className={styles.field}><span>Найти товары по названию или артикулу</span><div className={styles.searchField}><Search size={17} /><input autoFocus value={productSearchDraft} onChange={(event) => setProductSearchDraft(event.target.value)} placeholder="Например: рюкзак или SKU" /></div></label>
                  <p className={styles.hint}>Отметьте нужные товары. Для каждого ниже появятся поля цены и количества.</p>
                  {products.isLoading && <p className={styles.hint}>Ищу товары…</p>}
                  {products.error && <p className={styles.error} role="alert">Не удалось загрузить каталог товаров.</p>}
                  {products.data && !products.data.data.length && <p className={styles.hint}>Поиск ничего не нашёл. Сначала добавьте товар в каталоге.</p>}
                  <div className={styles.productPicker}>
                    {products.data?.data.map((product) => {
                      const alreadyAdded = offers.data?.some((offer) => offer.product.id === product.id) ?? false;
                      const checked = bulkOffers.some((entry) => entry.product.id === product.id);
                      return <label className={styles.productPick} key={product.id}>
                        <input type="checkbox" checked={checked} disabled={alreadyAdded || (!checked && bulkOffers.length >= 100)} onChange={() => toggleBulkProduct(product)} />
                        <span>{productName(product)} <small>· {product.sku}{alreadyAdded ? ' · уже добавлен' : product.status !== 'ACTIVE' ? ' · неактивен' : ''}</small></span>
                      </label>;
                    })}
                  </div>
                  {bulkOffers.map(({ product, draft }) => (
                    <div className={styles.bulkOfferCard} key={product.id}>
                      <div className={styles.bulkOfferHeader}><strong>{productName(product)} · {product.sku}</strong><button className={styles.textAction} type="button" onClick={() => toggleBulkProduct(product)}>Убрать</button></div>
                      <OfferFields draft={draft} onChange={(field, value) => setBulkOffers((current) => current.map((entry) => entry.product.id === product.id ? { ...entry, draft: { ...entry.draft, [field]: value } } : entry))} />
                    </div>
                  ))}
                </>
              )}
              {saveOffer.error && <p className={styles.error} role="alert">{saveOffer.error.message}</p>}
              <div className={styles.dialogActions}><button className={styles.cancelButton} type="button" onClick={() => setOfferDialog(false)}>Закрыть</button><button className={styles.saveButton} type="submit" disabled={saveOffer.isPending || (!editingOffer && !bulkOffers.length)}>{saveOffer.isPending ? 'Сохранение…' : editingOffer ? 'Сохранить предложение' : 'Сохранить выбранные (' + bulkOffers.length + ')'}</button></div>
            </form>
          </section>
        </div>
      )}

      {receiveOffer && selectedSupplier && (
        <div className={styles.dialogBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget && !receiveStock.isPending) setReceiveOffer(null); }}>
          <section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="receive-dialog-title">
            <div className={styles.dialogHeader}><div><h2 id="receive-dialog-title">Принять товар на наш склад</h2><p>{productName(receiveOffer.product)} · от {selectedSupplier.name}</p></div><button className={styles.closeButton} type="button" aria-label="Закрыть" onClick={() => setReceiveOffer(null)}><X size={20} /></button></div>
            <div className={styles.locationSummary}>Заявлено у поставщика: <strong>{receiveOffer.availableQuantity == null ? 'не указано' : `${receiveOffer.availableQuantity} шт.`}</strong>. На наш склад добавится только количество, которое вы подтвердите ниже.</div>
            <form onSubmit={submitReceive}>
              <label className={styles.field}><span>Наш склад *</span><select required value={receiveDraft.warehouseId} onChange={(event) => setReceiveDraft({ ...receiveDraft, warehouseId: event.target.value })}><option value="">Выберите склад</option>{warehouses.map((warehouse) => <option value={warehouse.id} key={warehouse.id}>{warehouse.name}</option>)}</select></label>
              <label className={styles.field}><span>Фактически получено, шт. *</span><input type="number" min="1" step="1" required value={receiveDraft.quantity} onChange={(event) => setReceiveDraft({ ...receiveDraft, quantity: event.target.value })} /></label>
              <div className={styles.formGrid}><label className={styles.field}><span>Фактическая цена за штуку *</span><input type="number" min="0" step="0.01" required value={receiveDraft.purchasePrice} onChange={(event) => setReceiveDraft({ ...receiveDraft, purchasePrice: event.target.value })} /></label><label className={styles.field}><span>Валюта</span><select value={receiveDraft.currency} onChange={(event) => setReceiveDraft({ ...receiveDraft, currency: event.target.value })}><option value="KGS">KGS · сом</option><option value="CNY">CNY · юань</option><option value="USD">USD · доллар</option></select></label></div>
              <label className={styles.field}><span>Номер накладной или заметка</span><textarea rows={2} maxLength={500} value={receiveDraft.notes} onChange={(event) => setReceiveDraft({ ...receiveDraft, notes: event.target.value })} /></label>
              {receiveStock.error && <p className={styles.error} role="alert">{receiveStock.error.message}</p>}
              <div className={styles.dialogActions}><button className={styles.cancelButton} type="button" onClick={() => setReceiveOffer(null)}>Отмена</button><button className={styles.saveButton} type="submit" disabled={receiveStock.isPending || !receiveDraft.warehouseId || !Number.isInteger(Number(receiveDraft.quantity)) || Number(receiveDraft.quantity) < 1}>{receiveStock.isPending ? 'Сохраняю…' : 'Подтвердить приход'}</button></div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
