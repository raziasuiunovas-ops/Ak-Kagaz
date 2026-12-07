import { FormEvent, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgePercent, Check, CircleOff, Clock3, Edit3, Image as ImageIcon, Package, Plus, Save, Search, X } from 'lucide-react';
import { StatCard } from '@/components/StatCard';
import { apiClient } from '@/services/api';
import styles from './CampaignsAdminPage.module.css';

interface PromotionProduct {
  id: string;
  sku: string;
  slug: string;
  status: string;
  nameRu: string;
  nameKy: string;
  shortDescriptionRu: string;
  shortDescriptionKy: string;
  thumbnailUrl: string | null;
  imageUrls: string[];
  originalPrice: number | null;
  currency: string;
  canPromote: boolean;
  cannotPromoteReason: string | null;
}

interface Promotion {
  id: string;
  productId: string;
  nameRu: string;
  nameKy: string;
  descriptionRu: string | null;
  descriptionKy: string | null;
  shortDescriptionRu: string | null;
  shortDescriptionKy: string | null;
  promotionalPrice: number | string;
  originalPrice: number | string;
  thumbnailUrl: string | null;
  imageUrls: string[];
  badgeText: string;
  badgeColor: string;
  startDate: string;
  endDate: string | null;
  isActive: boolean;
  sortOrder: number;
  product: {
    id: string;
    sku: string;
    slug: string;
    status: string;
    thumbnailUrl: string | null;
    nameRu: string;
    nameKy: string;
  } | null;
}

interface PageResponse<T> {
  data: T[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

interface PromotionSummary {
  total: number;
  active: number;
  inactive: number;
}

interface PromotionDraft {
  productId: string;
  nameRu: string;
  nameKy: string;
  descriptionRu: string;
  descriptionKy: string;
  shortDescriptionRu: string;
  shortDescriptionKy: string;
  promotionalPrice: string;
  badgeText: string;
  badgeColor: string;
  isActive: boolean;
}

const emptyDraft: PromotionDraft = {
  productId: '', nameRu: '', nameKy: '', descriptionRu: '', descriptionKy: '',
  shortDescriptionRu: '', shortDescriptionKy: '', promotionalPrice: '', badgeText: 'АКЦИЯ',
  badgeColor: '#dc2626', isActive: true,
};

const money = new Intl.NumberFormat('ru-KG', { maximumFractionDigits: 2 });

function formatMoney(value: number | string | null | undefined, currency = 'KGS') {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return 'Цена не указана';
  return `${money.format(Number(value))} ${currency === 'KGS' ? 'сом' : currency}`;
}

function discountPercent(original: number | string, promotional: number | string) {
  const oldPrice = Number(original);
  if (!oldPrice) return 0;
  return Math.max(0, Math.round((1 - Number(promotional) / oldPrice) * 100));
}

function promotionStatus(promotion: Promotion) {
  if (!promotion.isActive) return { label: 'Скрыта', className: styles.statusInactive };
  if (promotion.endDate && new Date(promotion.endDate).getTime() < Date.now()) {
    return { label: 'Срок прошёл · опубликована', className: styles.statusEnded };
  }
  return { label: 'Показывается на сайте', className: styles.statusActive };
}

export function CampaignsAdminPage() {
  const queryClient = useQueryClient();
  const [formMode, setFormMode] = useState<'create' | 'edit' | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<PromotionProduct | null>(null);
  const [editingPromotion, setEditingPromotion] = useState<Promotion | null>(null);
  const [draft, setDraft] = useState<PromotionDraft>(emptyDraft);
  const [productSearch, setProductSearch] = useState('');
  const [promotionSearch, setPromotionSearch] = useState('');
  const [message, setMessage] = useState('');

  const summary = useQuery({
    queryKey: ['admin', 'product-promotions-summary'],
    queryFn: () => apiClient.get<PromotionSummary>('/promotions/admin/summary'),
    refetchInterval: 15_000,
  });

  const promotions = useQuery({
    queryKey: ['admin', 'product-promotions', promotionSearch],
    queryFn: () => apiClient.get<PageResponse<Promotion>>('/promotions/admin/list', {
      params: { page: 1, limit: 100, ...(promotionSearch.trim() ? { search: promotionSearch.trim() } : {}) },
    }),
    refetchInterval: 15_000,
  });

  const products = useQuery({
    queryKey: ['admin', 'promotion-products', productSearch],
    queryFn: () => apiClient.get<PageResponse<PromotionProduct>>('/promotions/admin/products', {
      params: { page: 1, limit: 50, ...(productSearch.trim() ? { search: productSearch.trim() } : {}) },
    }),
    enabled: formMode === 'create',
  });

  const resetForm = () => {
    setFormMode(null);
    setSelectedProduct(null);
    setEditingPromotion(null);
    setDraft({ ...emptyDraft });
    setProductSearch('');
    setMessage('');
  };

  const invalidatePromotions = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin', 'product-promotions'] }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'product-promotions-summary'] }),
    ]);
  };

  const savePromotion = useMutation({
    mutationFn: () => {
      const payload = {
        ...draft,
        promotionalPrice: Number(draft.promotionalPrice),
        descriptionRu: draft.descriptionRu.trim() || null,
        descriptionKy: draft.descriptionKy.trim() || null,
        shortDescriptionRu: draft.shortDescriptionRu.trim() || null,
        shortDescriptionKy: draft.shortDescriptionKy.trim() || null,
      };
      return formMode === 'edit' && editingPromotion
        ? apiClient.put(`/promotions/admin/${editingPromotion.id}`, payload)
        : apiClient.post('/promotions/admin', payload);
    },
    onSuccess: async () => {
      const successMessage = formMode === 'edit' ? 'Изменения акции сохранены.' : 'Акция добавлена и показана в существующем разделе акционных товаров.';
      resetForm();
      setMessage(successMessage);
      await invalidatePromotions();
    },
    onError: (error) => setMessage(error.message || 'Не удалось сохранить акцию. Проверьте цену и данные товара.'),
  });

  const changeVisibility = useMutation({
    mutationFn: ({ promotion, isActive }: { promotion: Promotion; isActive: boolean }) =>
      apiClient.put(`/promotions/admin/${promotion.id}`, { isActive }),
    onSuccess: invalidatePromotions,
    onError: (error) => setMessage(error.message || 'Не удалось изменить публикацию акции.'),
  });

  const promotionRows = promotions.data?.data ?? [];
  const productRows = products.data?.data ?? [];
  const selectedAvailable = selectedProduct?.originalPrice;

  const filteredProducts = useMemo(() => productRows, [productRows]);

  const beginCreate = () => {
    setFormMode('create');
    setEditingPromotion(null);
    setSelectedProduct(null);
    setDraft({ ...emptyDraft });
    setProductSearch('');
    setMessage('');
  };

  const chooseProduct = (product: PromotionProduct) => {
    if (!product.canPromote) return;
    setSelectedProduct(product);
    setDraft((current) => ({
      ...current,
      productId: product.id,
      nameRu: product.nameRu,
      nameKy: product.nameKy,
      shortDescriptionRu: product.shortDescriptionRu,
      shortDescriptionKy: product.shortDescriptionKy,
      promotionalPrice: product.originalPrice ? (product.originalPrice * 0.9).toFixed(2).replace(/\.00$/, '') : '',
    }));
  };

  const beginEdit = (promotion: Promotion) => {
    setFormMode('edit');
    setEditingPromotion(promotion);
    setSelectedProduct(null);
    setDraft({
      productId: promotion.productId,
      nameRu: promotion.nameRu,
      nameKy: promotion.nameKy,
      descriptionRu: promotion.descriptionRu ?? '',
      descriptionKy: promotion.descriptionKy ?? '',
      shortDescriptionRu: promotion.shortDescriptionRu ?? '',
      shortDescriptionKy: promotion.shortDescriptionKy ?? '',
      promotionalPrice: String(promotion.promotionalPrice),
      badgeText: promotion.badgeText,
      badgeColor: /^#[\da-f]{6}$/i.test(promotion.badgeColor) ? promotion.badgeColor : '#dc2626',
      isActive: promotion.isActive,
    });
    setMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const updateDraft = <K extends keyof PromotionDraft>(key: K, value: PromotionDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');
    if (formMode === 'create' && !selectedProduct) {
      setMessage('Сначала найдите и выберите товар для акции.');
      return;
    }
    if (!draft.nameRu.trim() || !draft.nameKy.trim()) {
      setMessage('Заполните название акции на русском и кыргызском языках.');
      return;
    }
    const promoPrice = Number(draft.promotionalPrice);
    const originalPrice = Number(selectedProduct?.originalPrice ?? editingPromotion?.originalPrice);
    if (!Number.isFinite(promoPrice) || promoPrice <= 0 || promoPrice >= originalPrice) {
      setMessage(`Цена акции должна быть больше нуля и ниже обычной цены (${formatMoney(originalPrice)}).`);
      return;
    }
    savePromotion.mutate();
  };

  return (
    <div className={styles.page}>
      <div className={styles.heading}>
        <div>
          <h1 className={styles.title}>Акции товаров</h1>
          <p className={styles.subtitle}>Управляйте акционными ценами каталога. Карточки на главной и странице «Акции» сохраняют прежний вид.</p>
        </div>
        <button className={styles.primaryButton} type="button" onClick={formMode === 'create' ? resetForm : beginCreate}>
          {formMode === 'create' ? <X size={18} /> : <Plus size={18} />}
          {formMode === 'create' ? 'Закрыть форму' : 'Создать акцию'}
        </button>
      </div>

      <div className={styles.statsGrid}>
        <StatCard title="Всего акций" value={summary.data?.total ?? (summary.isError ? '—' : '…')} icon="celebration" color="blue" />
        <StatCard title="Показываются на сайте" value={summary.data?.active ?? (summary.isError ? '—' : '…')} icon="check_circle" color="green" />
        <StatCard title="Скрыты" value={summary.data?.inactive ?? (summary.isError ? '—' : '…')} icon="visibility_off" color="orange" />
      </div>

      {message && <div className={message.includes('сохранены') || message.includes('добавлена') ? styles.success : styles.error} role="status">{message}</div>}
      {summary.isError && <div className={styles.error} role="alert">Не удалось загрузить статистику акций: {summary.error.message}</div>}

      {formMode && (
        <form className={styles.form} onSubmit={submit}>
          <div className={styles.formHeading}>
            <div>
              <h2>{formMode === 'edit' ? 'Редактировать акцию' : 'Новая акция'}</h2>
              <p>Акция связана с обычным товаром. Его карточка и цена в каталоге не изменяются.</p>
            </div>
            {formMode === 'edit' && editingPromotion && (
              <label className={styles.toggle}>
                <input type="checkbox" checked={draft.isActive} onChange={(event) => updateDraft('isActive', event.target.checked)} />
                <span>{draft.isActive ? 'Показывать на сайте' : 'Скрыть от покупателей'}</span>
              </label>
            )}
          </div>

          {formMode === 'create' && (
            <section className={styles.productChooser} aria-labelledby="promotion-product-title">
              <div className={styles.sectionHeading}>
                <div><h3 id="promotion-product-title">1. Выберите товар</h3><p>Поиск по названию или артикулу. Активные товары с розничной ценой доступны для выбора.</p></div>
                <label className={styles.searchBox}>
                  <Search size={17} />
                  <span className={styles.visuallyHidden}>Найти товар</span>
                  <input value={productSearch} onChange={(event) => setProductSearch(event.target.value)} placeholder="Название или артикул" />
                </label>
              </div>
              {products.isLoading ? <div className={styles.state}>Загружаю каталог…</div> : products.isError ? (
                <div className={styles.error}>Не удалось загрузить товары: {products.error.message}</div>
              ) : (
                <div className={styles.productList}>
                  {filteredProducts.map((product) => {
                    const chosen = selectedProduct?.id === product.id;
                    return (
                      <button key={product.id} type="button" disabled={!product.canPromote} onClick={() => chooseProduct(product)} className={`${styles.productOption} ${chosen ? styles.productOptionSelected : ''} ${!product.canPromote ? styles.productOptionDisabled : ''}`}>
                        <span className={styles.thumbnail}>{product.thumbnailUrl ? <img src={product.thumbnailUrl} alt="" loading="lazy" /> : <ImageIcon size={21} />}</span>
                        <span className={styles.productInfo}><strong>{product.nameRu}</strong><small>{product.sku}{!product.canPromote && ` · ${product.cannotPromoteReason ?? 'Недоступен для акции'}`}</small></span>
                        <span className={styles.productPrice}>{formatMoney(product.originalPrice, product.currency)}</span>
                        {chosen && <Check size={18} className={styles.checkIcon} />}
                      </button>
                    );
                  })}
                  {!filteredProducts.length && <div className={styles.state}>{productSearch ? 'По этому запросу товары не найдены.' : 'В каталоге пока нет товаров.'}</div>}
                </div>
              )}
              {selectedProduct && (
                <div className={styles.selectedProduct}>
                  <Check size={18} />
                  <span>Выбран товар <strong>{selectedProduct.nameRu}</strong></span>
                  <span>Обычная цена: <strong>{formatMoney(selectedAvailable, selectedProduct.currency)}</strong></span>
                </div>
              )}
            </section>
          )}

          {(formMode === 'edit' || selectedProduct) && (
            <>
              <div className={styles.formSectionTitle}><span>2</span><h3>Информация и скидка</h3></div>
              <div className={styles.formGrid}>
                <label className={styles.field}><span>Название акции на русском *</span><input required maxLength={180} value={draft.nameRu} onChange={(event) => updateDraft('nameRu', event.target.value)} /></label>
                <label className={styles.field}><span>Название акции на кыргызском *</span><input required maxLength={180} value={draft.nameKy} onChange={(event) => updateDraft('nameKy', event.target.value)} /></label>
                <label className={styles.field}><span>Короткий текст на русском</span><input maxLength={240} value={draft.shortDescriptionRu} onChange={(event) => updateDraft('shortDescriptionRu', event.target.value)} /></label>
                <label className={styles.field}><span>Кыскача текст кыргызча</span><input maxLength={240} value={draft.shortDescriptionKy} onChange={(event) => updateDraft('shortDescriptionKy', event.target.value)} /></label>
                <label className={`${styles.field} ${styles.fullWidth}`}><span>Описание акции на русском</span><textarea rows={3} maxLength={1000} value={draft.descriptionRu} onChange={(event) => updateDraft('descriptionRu', event.target.value)} /></label>
                <label className={`${styles.field} ${styles.fullWidth}`}><span>Акциянын сүрөттөмөсү кыргызча</span><textarea rows={3} maxLength={1000} value={draft.descriptionKy} onChange={(event) => updateDraft('descriptionKy', event.target.value)} /></label>
                <label className={styles.field}>
                  <span>Обычная цена товара</span>
                  <input readOnly value={formatMoney(selectedAvailable ?? editingPromotion?.originalPrice)} />
                </label>
                <label className={styles.field}>
                  <span>Цена по акции *</span>
                  <input required type="number" min="0.01" step="0.01" value={draft.promotionalPrice} onChange={(event) => updateDraft('promotionalPrice', event.target.value)} />
                </label>
                <label className={styles.field}><span>Текст бейджа</span><input maxLength={40} value={draft.badgeText} onChange={(event) => updateDraft('badgeText', event.target.value)} placeholder="АКЦИЯ" /></label>
                <label className={styles.field}><span>Цвет бейджа</span><span className={styles.colorField}><input type="color" value={draft.badgeColor} onChange={(event) => updateDraft('badgeColor', event.target.value)} /><span>{draft.badgeColor.toUpperCase()}</span></span></label>
              </div>
              {formMode === 'create' && selectedProduct && (
                <p className={styles.discountHint}><BadgePercent size={17} /> Для удобства подставлена примерная скидка 10%. Проверьте и при необходимости измените цену.</p>
              )}
              <div className={styles.formActions}>
                <p>Публикация управляется переключателем. Даты сохраняются в акции; текущая витрина продолжает показывать активные акции как прежде.</p>
                <div><button type="button" className={styles.secondaryButton} onClick={resetForm}>Отмена</button><button type="submit" className={styles.primaryButton} disabled={savePromotion.isPending}>{savePromotion.isPending ? 'Сохраняю…' : <><Save size={17} /> Сохранить</>}</button></div>
              </div>
            </>
          )}
        </form>
      )}

      <section className={styles.listSection}>
        <div className={styles.listHeading}>
          <div><h2>Акционные товары</h2><p>Эти же товары остаются в каталоге. Изменение акции не переписывает цену или карточку товара.</p></div>
          <label className={styles.searchBox}><Search size={17} /><span className={styles.visuallyHidden}>Поиск акций</span><input value={promotionSearch} onChange={(event) => setPromotionSearch(event.target.value)} placeholder="Поиск товара или акции" /></label>
        </div>

        {promotions.isLoading ? <div className={styles.state}>Загружаю акции…</div> : promotions.isError ? (
          <div className={styles.error}>Не удалось загрузить акции: {promotions.error.message}</div>
        ) : !promotionRows.length ? (
          <div className={styles.emptyState}><BadgePercent size={32} /><strong>{promotionSearch ? 'Акции не найдены' : 'Акций пока нет'}</strong><span>{promotionSearch ? 'Измените запрос поиска.' : 'Создайте акцию для существующего товара — она появится в текущей секции сайта.'}</span></div>
        ) : (
          <>
            <div className={styles.promotionList}>
              {promotionRows.map((promotion) => {
                const status = promotionStatus(promotion);
                const image = promotion.thumbnailUrl ?? promotion.product?.thumbnailUrl;
                return (
                  <article className={styles.promotionRow} key={promotion.id}>
                    <span className={styles.thumbnail}>{image ? <img src={image} alt="" loading="lazy" /> : <Package size={22} />}</span>
                    <div className={styles.promotionInfo}>
                      <strong>{promotion.nameRu}</strong>
                      <span>{promotion.product?.sku ?? 'Товар каталога'} · {promotion.nameKy}</span>
                      <span className={`${styles.status} ${status.className}`}>{promotion.isActive ? <Check size={14} /> : <CircleOff size={14} />}{status.label}</span>
                    </div>
                    <div className={styles.priceBlock}>
                      <strong>{formatMoney(promotion.promotionalPrice)}</strong>
                      <span><s>{formatMoney(promotion.originalPrice)}</s> · −{discountPercent(promotion.originalPrice, promotion.promotionalPrice)}%</span>
                    </div>
                    {promotion.endDate && <span className={styles.endDate}><Clock3 size={15} /> до {new Intl.DateTimeFormat('ru-KG', { dateStyle: 'medium' }).format(new Date(promotion.endDate))}</span>}
                    <div className={styles.rowActions}>
                      <button type="button" className={styles.iconButton} onClick={() => beginEdit(promotion)} aria-label={`Редактировать: ${promotion.nameRu}`}><Edit3 size={17} /></button>
                      <button type="button" className={promotion.isActive ? styles.secondaryButton : styles.primaryButton} disabled={changeVisibility.isPending} onClick={() => changeVisibility.mutate({ promotion, isActive: !promotion.isActive })}>
                        {promotion.isActive ? 'Скрыть' : 'Опубликовать'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
            <div className={styles.listFooter}>Показано {promotionRows.length} из {promotions.data?.meta.total ?? promotionRows.length} акций</div>
          </>
        )}
      </section>
    </div>
  );
}
