import { FormEvent, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, BadgePercent, Check, Eye, Package, Plus, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Bundle, BundleType, Product } from '@/types';
import { Select } from '@/components/Select';
import { apiClient } from '@/services/api';
import { StatCard } from '@/components/StatCard';
import styles from './BundlesAdminPage.module.css';

interface BundleListResponse {
  data: Bundle[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

interface BundleDraft {
  slug: string;
  type: BundleType;
  nameRu: string;
  nameKy: string;
  descriptionRu: string;
  descriptionKy: string;
  discountPercent: number;
  quantities: Record<string, number>;
}

const emptyDraft: BundleDraft = {
  slug: '', type: 'SCHOOL_KIT', nameRu: '', nameKy: '', descriptionRu: '', descriptionKy: '', discountPercent: 0, quantities: {},
};

const bundleTypeLabels: Record<BundleType, string> = {
  SCHOOL_KIT: 'Школьный набор',
  OFFICE_SET: 'Офисный набор',
  ART_SET: 'Творческий набор',
  SEASONAL: 'Сезонный набор',
  CUSTOM: 'Другое',
};

const money = new Intl.NumberFormat('ru-KG', { maximumFractionDigits: 0 });

const transliteration: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
};

function makeSlug(value: string) {
  return value.toLowerCase().split('').map((character) => transliteration[character] ?? character)
    .join('').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function getPrice(product: Product) {
  return product.prices.find((price) => price.isActive && !price.isEstimate)?.sellingPrice ?? 0;
}

function bundleName(bundle: Bundle) {
  return bundle.translations.find((translation) => translation.locale === 'ru')?.name ?? bundle.slug;
}

export function BundlesAdminPage() {
  const queryClient = useQueryClient();
  const [isCreating, setIsCreating] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [draft, setDraft] = useState<BundleDraft>(emptyDraft);
  const [discountDrafts, setDiscountDrafts] = useState<Record<string, string>>({});
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const bundles = useQuery({
    queryKey: ['admin', 'bundles'],
    queryFn: () => apiClient.get<BundleListResponse>('/bundles/admin/list', { params: { page: 1, limit: 100 } }),
    refetchInterval: 15_000,
  });

  const products = useQuery({
    queryKey: ['admin', 'bundle-products'],
    queryFn: () => apiClient.get<{ data: Product[] }>('/products/admin/list', { params: { page: 1, limit: 100 } }),
  });

  const publishedProducts = (products.data?.data ?? []).filter((product) => product.status === 'ACTIVE');
  const matchingProducts = useMemo(() => {
    const query = productSearch.trim().toLocaleLowerCase();
    if (!query) return publishedProducts;
    return publishedProducts.filter((product) => {
      const names = product.translations.map((translation) => translation.name.toLocaleLowerCase()).join(' ');
      return names.includes(query) || product.sku.toLocaleLowerCase().includes(query);
    });
  }, [publishedProducts, productSearch]);

  const createBundle = useMutation({
    mutationFn: (value: BundleDraft) => {
      const items = Object.entries(value.quantities).map(([productId, quantity], sortOrder) => ({ productId, quantity, sortOrder }));
      const cover = publishedProducts.find((product) => value.quantities[product.id])?.thumbnailUrl;
      return apiClient.post('/bundles', {
        slug: value.slug,
        type: value.type,
        imageUrl: cover,
        discountPercent: value.discountPercent,
        isActive: true,
        sortOrder: bundles.data?.meta.total ?? 0,
        translations: [
          { locale: 'ru', name: value.nameRu.trim(), description: value.descriptionRu.trim() },
          { locale: 'ky', name: value.nameKy.trim(), description: value.descriptionKy.trim() },
        ],
        items,
      });
    },
    onSuccess: async () => {
      setDraft(emptyDraft);
      setSlugTouched(false);
      setIsCreating(false);
      setErrorMessage('');
      setSuccessMessage('Набор опубликован. Скидка применяется только к этому набору.');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'bundles'] });
      await queryClient.invalidateQueries({ queryKey: ['bundles'] });
    },
    onError: (error) => setErrorMessage(error.message || 'Не удалось создать набор.'),
  });

  const toggleBundle = useMutation({
    mutationFn: ({ bundle, isActive }: { bundle: Bundle; isActive: boolean }) =>
      apiClient.put(`/bundles/${bundle.id}`, { isActive }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'bundles'] });
      await queryClient.invalidateQueries({ queryKey: ['bundles'] });
    },
    onError: (error) => setErrorMessage(error.message || 'Не удалось изменить публикацию.'),
  });

  const updateBundleDiscount = useMutation({
    mutationFn: ({ bundleId, discountPercent }: { bundleId: string; discountPercent: number }) =>
      apiClient.put(`/bundles/${bundleId}`, { discountPercent }),
    onSuccess: async () => {
      setErrorMessage('');
      setSuccessMessage('Скидка на набор обновлена. В каталоге и на главной останется в секции наборов.');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'bundles'] });
      await queryClient.invalidateQueries({ queryKey: ['bundles'] });
    },
    onError: (error) => setErrorMessage(error.message || 'Не удалось изменить скидку на набор.'),
  });

  const allBundles = bundles.data?.data ?? [];
  const activeCount = allBundles.filter((bundle) => bundle.isActive).length;
  const discountedCount = allBundles.filter((bundle) => bundle.discountPercentage > 0).length;
  const selectedCount = Object.keys(draft.quantities).length;

  const updateDraft = <K extends keyof BundleDraft>(key: K, value: BundleDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  const updateNameRu = (nameRu: string) => {
    setDraft((current) => ({
      ...current,
      nameRu,
      ...(!slugTouched ? { slug: makeSlug(nameRu) } : {}),
    }));
  };

  const toggleProduct = (productId: string, checked: boolean) => {
    setDraft((current) => {
      const quantities = { ...current.quantities };
      if (checked) quantities[productId] = 1;
      else delete quantities[productId];
      return { ...current, quantities };
    });
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage('');
    if (!draft.slug.trim() || !draft.nameRu.trim() || !draft.nameKy.trim()) {
      setErrorMessage('Заполните адрес и названия набора на русском и кыргызском языках.');
      return;
    }
    if (!selectedCount) {
      setErrorMessage('Добавьте в набор хотя бы один опубликованный товар.');
      return;
    }
    createBundle.mutate(draft);
  };

  const saveBundleDiscount = (bundle: Bundle) => {
    const rawValue = discountDrafts[bundle.id] ?? String(bundle.discountPercentage);
    const discountPercent = Number(rawValue);
    if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) {
      setErrorMessage('Укажите скидку от 0 до 100%. Чтобы отключить акцию, установите 0%.');
      setSuccessMessage('');
      return;
    }
    setErrorMessage('');
    setSuccessMessage('');
    updateBundleDiscount.mutate({ bundleId: bundle.id, discountPercent });
  };

  return (
    <div className={styles.page}>
      <div className={styles.heading}>
        <div>
          <h1 className={styles.title}>Наборы</h1>
          <p className={styles.muted}>Собирайте тематические наборы из каталога. Опубликованные наборы появятся на главной и в каталоге наборов.</p>
        </div>
        <button className={styles.primaryButton} type="button" onClick={() => { setIsCreating((open) => !open); setErrorMessage(''); }}>
          <Plus size={18} /> {isCreating ? 'Закрыть форму' : 'Создать набор'}
        </button>
      </div>

      <div className={styles.statsGrid}>
        <StatCard title="Всего наборов" value={bundles.data?.meta.total ?? (bundles.isError ? '—' : '…')} icon="inventory" color="blue" />
        <StatCard title="Активных" value={activeCount} icon="check_circle" color="green" />
        <StatCard title="Со скидкой" value={discountedCount} icon="discount" color="orange" />
      </div>

      {errorMessage && <div className={styles.error} role="alert">{errorMessage}</div>}
      {successMessage && <div className={styles.success} role="status">{successMessage}</div>}
      {bundles.error && <div className={styles.error} role="alert">Не удалось загрузить наборы: {bundles.error.message}</div>}

      {isCreating && (
        <form className={styles.form} onSubmit={submit}>
          <div className={styles.formHeading}>
            <div>
              <h2>Новый набор</h2>
              <p>Выберите товары и заполните название и описание на двух языках.</p>
            </div>
            <span className={styles.draftBadge}>После сохранения будет опубликован</span>
          </div>

          <div className={styles.formGrid}>
            <label className={styles.field}>
              <span>Название на русском *</span>
              <input required value={draft.nameRu} onChange={(event) => updateNameRu(event.target.value)} placeholder="Например, Школьный старт" />
            </label>
            <label className={styles.field}>
              <span>Название на кыргызском *</span>
              <input required value={draft.nameKy} onChange={(event) => updateDraft('nameKy', event.target.value)} placeholder="Мисалы, Мектепке даярдык" />
            </label>
            <label className={styles.field}>
              <span>Адрес набора *</span>
              <input required value={draft.slug} onChange={(event) => { setSlugTouched(true); updateDraft('slug', makeSlug(event.target.value)); }} placeholder="school-starter" />
            </label>
            <div className={styles.field}>
              <span>Тип набора</span>
              <Select
                value={draft.type}
                ariaLabel="Тип набора"
                onChange={(value) => updateDraft('type', value as BundleType)}
                options={Object.entries(bundleTypeLabels).map(([value, label]) => ({ value, label }))}
              />
            </div>
            <label className={styles.field}>
              <span>Скидка на набор, %</span>
              <input type="number" min={0} max={100} step={1} value={draft.discountPercent} onChange={(event) => updateDraft('discountPercent', Math.min(100, Math.max(0, Number(event.target.value) || 0)))} />
              <small>0% — без акции. Скидка действует на набор и не добавляет его в акции товаров.</small>
            </label>
            <label className={`${styles.field} ${styles.fullWidth}`}>
              <span>Описание на русском</span>
              <textarea rows={3} value={draft.descriptionRu} onChange={(event) => updateDraft('descriptionRu', event.target.value)} placeholder="Для кого этот набор и чем он удобен?" />
            </label>
            <label className={`${styles.field} ${styles.fullWidth}`}>
              <span>Описание на кыргызском</span>
              <textarea rows={3} value={draft.descriptionKy} onChange={(event) => updateDraft('descriptionKy', event.target.value)} placeholder="Бул топтом кимге арналган жана эмнеси менен ыңгайлуу?" />
            </label>
          </div>

          <div className={styles.productsHeader}>
            <div>
              <h3>Состав набора</h3>
              <p>Выбрано: {selectedCount}. Обложка возьмётся из первого выбранного товара.</p>
            </div>
            <label className={styles.searchForm}>
              <Search size={17} />
              <span className={styles.visuallyHidden}>Поиск товаров</span>
              <input value={productSearch} onChange={(event) => setProductSearch(event.target.value)} placeholder="Найти товар" />
            </label>
          </div>

          {products.isLoading ? <p className={styles.muted}>Загружаю товары…</p> : products.error ? <p className={styles.error}>Не удалось загрузить каталог товаров.</p> : (
            <div className={styles.productPicker}>
              {matchingProducts.map((product) => {
                const translation = product.translations.find((entry) => entry.locale === 'ru') ?? product.translations[0];
                const isSelected = !!draft.quantities[product.id];
                return (
                  <label key={product.id} className={`${styles.productOption} ${isSelected ? styles.productOptionSelected : ''}`}>
                    <input type="checkbox" checked={isSelected} onChange={(event) => toggleProduct(product.id, event.target.checked)} />
                    {product.thumbnailUrl ? <img src={product.thumbnailUrl} alt="" loading="lazy" /> : <Package size={20} />}
                    <span className={styles.productOptionInfo}><strong>{translation?.name ?? product.sku}</strong><small>{product.sku}</small></span>
                    <span className={styles.productOptionPrice}>{money.format(getPrice(product))} сом</span>
                    {isSelected && <Check className={styles.selectedIcon} size={17} />}
                  </label>
                );
              })}
              {!matchingProducts.length && <p className={styles.muted}>Подходящие опубликованные товары не найдены.</p>}
            </div>
          )}

          {selectedCount > 0 && (
            <div className={styles.selectedSummary}>
              {Object.entries(draft.quantities).map(([productId, quantity]) => {
                const product = publishedProducts.find((item) => item.id === productId);
                if (!product) return null;
                const name = product.translations.find((entry) => entry.locale === 'ru')?.name ?? product.sku;
                return (
                  <label className={styles.quantityRow} key={productId}>
                    <span>{name}</span>
                    <span>{money.format(getPrice(product))} сом</span>
                    <input aria-label={`Количество: ${name}`} type="number" min={1} max={100} value={quantity} onChange={(event) => updateDraft('quantities', { ...draft.quantities, [productId]: Math.min(100, Math.max(1, Number(event.target.value) || 1)) })} />
                  </label>
                );
              })}
              <div className={styles.totalLine}>
                <span>Стоимость по текущим ценам</span>
                <strong>{money.format(Object.entries(draft.quantities).reduce((sum, [id, quantity]) => {
                  const product = publishedProducts.find((item) => item.id === id);
                  return sum + (product ? getPrice(product) * quantity : 0);
                }, 0))} сом</strong>
              </div>
            </div>
          )}

          <div className={styles.formActions}>
            <span className={styles.muted}>{draft.discountPercent > 0 ? `Для покупателей будет показана скидка ${draft.discountPercent}% с новой и прежней ценой.` : 'Без скидки набор будет опубликован по текущим ценам.'}</span>
            <button className={styles.primaryButton} type="submit" disabled={createBundle.isPending || products.isLoading}>
              {createBundle.isPending ? 'Сохраняю…' : 'Сохранить и опубликовать'} <ArrowRight size={17} />
            </button>
          </div>
        </form>
      )}

      <section className={styles.listSection}>
        <div className={styles.listHeading}>
          <div><h2>Созданные наборы</h2><p>Выключенные наборы остаются в админке и скрываются от покупателей.</p></div>
        </div>
        {bundles.isLoading ? <div className={styles.emptyState}>Загружаю наборы…</div> : !allBundles.length ? (
          <div className={styles.emptyState}><Package size={34} /><strong>Наборов пока нет</strong><span>Создайте первый тематический набор — он появится на главной после публикации.</span></div>
        ) : (
          <div className={styles.bundleList}>
            {allBundles.map((bundle) => (
              <article className={styles.bundleRow} key={bundle.id}>
                {bundle.imageUrl ? <img className={styles.bundleImage} src={bundle.imageUrl} alt="" loading="lazy" /> : <div className={styles.bundleImagePlaceholder}><Package size={24} /></div>}
                <div className={styles.bundleInfo}>
                  <strong>{bundleName(bundle)}</strong>
                  <span>{bundleTypeLabels[bundle.type] ?? bundle.type} · {bundle.items.length} товаров</span>
                  <span className={styles.bundlePrices}>{bundle.discountPercentage > 0 && <del>{money.format(bundle.totalPrice)} сом</del>}<strong>{money.format(bundle.finalPrice)} сом</strong>{bundle.discountPercentage > 0 && <em>Акция −{Math.round(bundle.discountPercentage)}%</em>}</span>
                </div>
                <div className={styles.discountEditor}>
                  <label><BadgePercent size={16} /><span className={styles.visuallyHidden}>Скидка на набор {bundleName(bundle)}, в процентах</span><input type="number" min={0} max={100} step={1} value={discountDrafts[bundle.id] ?? String(Math.round(bundle.discountPercentage))} onChange={(event) => setDiscountDrafts((current) => ({ ...current, [bundle.id]: event.target.value }))} /></label>
                  <button className={styles.discountSaveButton} type="button" disabled={updateBundleDiscount.isPending} onClick={() => saveBundleDiscount(bundle)}>{updateBundleDiscount.isPending ? 'Сохраняю…' : 'Сохранить скидку'}</button>
                </div>
                <span className={`${styles.status} ${bundle.isActive ? styles.statusActive : styles.statusInactive}`}>{bundle.isActive ? 'Опубликован' : 'Скрыт'}</span>
                {bundle.isActive && <Link className={styles.previewLink} to={`/bundles/${bundle.slug}`} target="_blank" rel="noreferrer"><Eye size={17} /> Открыть</Link>}
                <button className={bundle.isActive ? styles.secondaryButton : styles.primaryButton} type="button" disabled={toggleBundle.isPending} onClick={() => toggleBundle.mutate({ bundle, isActive: !bundle.isActive })}>
                  {bundle.isActive ? 'Скрыть' : 'Опубликовать'}
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
