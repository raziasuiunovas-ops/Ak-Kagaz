import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { apiClient } from '@/services/api';
import styles from './ProductPricesModal.module.css';

interface ProductPriceTier {
  id: string;
  name: string;
  displayNameRu: string;
  displayNameKy: string;
  minQuantity: number;
  isActive: boolean;
}

interface ProductPrice {
  id: string;
  productId: string;
  tierId: string;
  sellingPrice: number;
  purchasePrice: number | null;
  isActive: boolean;
  isEstimate: boolean;
}

interface ListResponse<T> {
  data: T[];
}

interface Draft {
  purchasePrice: string;
  sellingPrice: string;
}

interface ProductPricesModalProps {
  product: { id: string; name: string; sku: string };
  onClose: () => void;
}

export function ProductPricesModal({ product, onClose }: ProductPricesModalProps) {
  const queryClient = useQueryClient();
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [validationError, setValidationError] = useState('');

  const tiersQuery = useQuery({
    queryKey: ['admin', 'price-tiers'],
    queryFn: () => apiClient.get<ListResponse<ProductPriceTier>>('/pricing/tiers', {
      params: { page: 1, limit: 100 },
    }),
  });

  const pricesQuery = useQuery({
    queryKey: ['admin', 'product-prices', product.id],
    queryFn: () => apiClient.get<ListResponse<ProductPrice>>('/pricing/prices', {
      params: { page: 1, limit: 100, productId: product.id },
    }),
  });

  const tiers = tiersQuery.data?.data ?? [];
  const activeTiers = useMemo(() => tiers.filter((tier) => tier.isActive).sort((a, b) => a.minQuantity - b.minQuantity), [tiers]);
  const retailTier = tiers.find((tier) => tier.name === 'RETAIL') ?? tiers.find((tier) => tier.minQuantity <= 1);
  const hasActiveBaseTier = activeTiers.some((tier) => tier.minQuantity <= 1);

  useEffect(() => {
    if (!tiersQuery.data || !pricesQuery.data) return;
    const priceByTier = new Map(pricesQuery.data.data.map((price) => [price.tierId, price]));
    const nextDrafts: Record<string, Draft> = {};

    for (const tier of tiersQuery.data.data) {
      const price = priceByTier.get(tier.id);
      nextDrafts[tier.id] = {
        purchasePrice: price?.purchasePrice == null ? '' : String(price.purchasePrice),
        sellingPrice: price ? String(price.sellingPrice) : '',
      };
    }
    setDrafts(nextDrafts);
  }, [tiersQuery.data, pricesQuery.data]);

  const savePrice = useMutation({
    mutationFn: async (tierId: string) => {
      const draft = drafts[tierId];
      if (!draft) throw new Error('Цена не найдена. Обновите страницу и попробуйте ещё раз.');
      const existing = pricesQuery.data?.data.find((price) => price.tierId === tierId);
      const body = {
        purchasePrice: Number(draft.purchasePrice),
        sellingPrice: Number(draft.sellingPrice),
        isEstimate: false,
        isActive: true,
        effectiveFrom: new Date().toISOString(),
        effectiveUntil: null,
      };

      if (existing) {
        return apiClient.put(`/pricing/prices/${existing.id}`, body);
      }
      return apiClient.post('/pricing/prices', {
        productId: product.id,
        tierId,
        currency: 'KGS',
        ...body,
      });
    },
    onSuccess: async () => {
      setValidationError('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin', 'product-prices', product.id] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'prices'] }),
        queryClient.invalidateQueries({ queryKey: ['products'] }),
        queryClient.invalidateQueries({ queryKey: ['product', product.id] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'product', product.id] }),
      ]);
    },
  });

  const setupRetailTier = useMutation({
    mutationFn: () => retailTier
      ? apiClient.put(`/pricing/tiers/${retailTier.id}`, { minQuantity: 1, isActive: true })
      : apiClient.post('/pricing/tiers', {
          name: 'RETAIL',
          displayNameRu: 'Розничная цена',
          displayNameKy: 'Чекене баа',
          minQuantity: 1,
          discountPercent: 0,
          isActive: true,
        }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'price-tiers'] });
    },
  });

  const updateDraft = (tierId: string, key: keyof Draft, value: string) => {
    setDrafts((current) => ({
      ...current,
      [tierId]: { ...(current[tierId] ?? { purchasePrice: '', sellingPrice: '' }), [key]: value },
    }));
  };

  const submitPrice = (event: FormEvent<HTMLFormElement>, tierId: string) => {
    event.preventDefault();
    const draft = drafts[tierId];
    if (!draft || draft.purchasePrice.trim() === '' || draft.sellingPrice.trim() === '') {
      setValidationError('Заполните закупочную и продажную цены.');
      return;
    }
    const purchasePrice = Number(draft.purchasePrice);
    const sellingPrice = Number(draft.sellingPrice);
    if (!Number.isFinite(purchasePrice) || !Number.isFinite(sellingPrice) || purchasePrice < 0 || sellingPrice < 0) {
      setValidationError('Введите цены не меньше нуля.');
      return;
    }
    if (sellingPrice < purchasePrice) {
      setValidationError('Цена продажи не должна быть ниже закупочной цены.');
      return;
    }
    setValidationError('');
    savePrice.mutate(tierId);
  };

  return (
    <div className={styles.backdrop} onMouseDown={(event) => { if (event.target === event.currentTarget && !savePrice.isPending) onClose(); }}>
      <section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="price-dialog-title">
        <header className={styles.header}>
          <div>
            <h2 id="price-dialog-title">Цены товара</h2>
            <p>{product.name} · {product.sku}</p>
          </div>
          <button className={styles.closeButton} type="button" aria-label="Закрыть" onClick={onClose} disabled={savePrice.isPending}>
            <X size={20} />
          </button>
        </header>

        {(tiersQuery.isLoading || pricesQuery.isLoading) && <p className={styles.message}>Загрузка цен…</p>}
        {(tiersQuery.error || pricesQuery.error) && (
          <p className={styles.error} role="alert">Не удалось загрузить цены. Обновите страницу и попробуйте ещё раз.</p>
        )}

        {!tiersQuery.isLoading && !tiersQuery.error && activeTiers.length === 0 && (
          <div className={styles.emptyState}>
            <p>Нет активных уровней цен. Создайте основной розничный уровень, чтобы задать цену товара.</p>
            <button className={styles.primaryButton} type="button" onClick={() => setupRetailTier.mutate()} disabled={setupRetailTier.isPending}>
              {setupRetailTier.isPending ? 'Сохранение…' : retailTier ? 'Включить розничный уровень' : 'Создать розничный уровень'}
            </button>
            {setupRetailTier.error && <p className={styles.error} role="alert">{setupRetailTier.error.message}</p>}
          </div>
        )}

        {!tiersQuery.isLoading && !tiersQuery.error && activeTiers.length > 0 && (
          <>
            {!hasActiveBaseTier && (
              <div className={styles.notice}>
                <span>Нет активного розничного уровня для покупки от одной штуки.</span>
                <button type="button" onClick={() => setupRetailTier.mutate()} disabled={setupRetailTier.isPending}>
                  {setupRetailTier.isPending ? 'Сохранение…' : retailTier ? 'Включить розничный уровень' : 'Добавить розничный уровень'}
                </button>
              </div>
            )}

            {activeTiers.map((tier) => {
              const currentPrice = pricesQuery.data?.data.find((price) => price.tierId === tier.id);
              const tierLabel = `${tier.displayNameRu || tier.displayNameKy} (минимум: ${tier.minQuantity} шт.)`;
              const isSavingThisTier = savePrice.isPending && savePrice.variables === tier.id;
              const hasErrorForTier = savePrice.isError && savePrice.variables === tier.id;
              return (
                <form className={styles.tierCard} key={tier.id} onSubmit={(event) => submitPrice(event, tier.id)}>
                  <div className={styles.tierHeading}>
                    <div><h3>{tierLabel}</h3><p>{currentPrice ? (currentPrice.isEstimate ? 'Предварительная цена — покупатели увидят её после подтверждения' : currentPrice.isActive ? 'Цена активна' : 'Цена отключена') : 'Для этого уровня цена ещё не задана'}</p></div>
                    {currentPrice && <span className={currentPrice.isActive && !currentPrice.isEstimate ? styles.activeBadge : styles.inactiveBadge}>{currentPrice.isActive && !currentPrice.isEstimate ? 'Активна' : 'Неактивна'}</span>}
                  </div>
                  <div className={styles.priceFields}>
                    <label>
                      <span>Закупочная цена (KGS)</span>
                      <input type="number" min="0" step="0.01" required value={drafts[tier.id]?.purchasePrice ?? ''} onChange={(event) => updateDraft(tier.id, 'purchasePrice', event.target.value)} />
                    </label>
                    <label>
                      <span>Цена продажи (KGS)</span>
                      <input type="number" min="0" step="0.01" required value={drafts[tier.id]?.sellingPrice ?? ''} onChange={(event) => updateDraft(tier.id, 'sellingPrice', event.target.value)} />
                    </label>
                  </div>
                  <button className={styles.saveButton} type="submit" disabled={savePrice.isPending || tiersQuery.isLoading || pricesQuery.isLoading || Boolean(pricesQuery.error)}>
                    {isSavingThisTier ? 'Сохранение…' : currentPrice ? 'Сохранить цену' : 'Добавить цену'}
                  </button>
                  {hasErrorForTier && savePrice.error && <p className={styles.error} role="alert">{savePrice.error.message}</p>}
                </form>
              );
            })}
            {validationError && <p className={styles.error} role="alert">{validationError}</p>}
            {setupRetailTier.error && <p className={styles.error} role="alert">{setupRetailTier.error.message}</p>}
          </>
        )}
      </section>
    </div>
  );
}
