import { useEffect, useState, useMemo } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { ShoppingCart, Plus, Minus, Package, ArrowLeft, ArrowUpRight, ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import { Container } from '@/components/Container';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { useBundleBySlug, useAddBundleToCart } from '@/hooks';
import { useLocale } from '@/contexts/LocaleContext';
import styles from './BundleDetailPage.module.css';

export function BundleDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { t, locale } = useLocale();

  const { data: bundle, isLoading, error } = useBundleBySlug(slug || '', locale);
  const addToCart = useAddBundleToCart();

  // Track custom quantities for each item
  const [customQuantities, setCustomQuantities] = useState<Record<string, number>>({});
  const [activeBundleItemIndex, setActiveBundleItemIndex] = useState(0);
  const [selectedItemPhotoIndex, setSelectedItemPhotoIndex] = useState(0);
  const [isItemGalleryOpen, setIsItemGalleryOpen] = useState(false);

  const translation = bundle?.translations.find((tr) => tr.locale === locale) || bundle?.translations[0];
  const displayBundleItems = bundle?.items.filter((item) => item.product) ?? [];
  const safeActiveBundleItemIndex = Math.min(activeBundleItemIndex, Math.max(displayBundleItems.length - 1, 0));
  const activeBundleItem = displayBundleItems[safeActiveBundleItemIndex];
  const activeProduct = activeBundleItem?.product;
  const activeProductTranslation = activeProduct?.translations.find((tr) => tr.locale === locale) || activeProduct?.translations[0];
  const activeProductImages = useMemo(() => {
    if (!activeProduct) return [];

    const gallery = [
      activeProduct.thumbnailUrl,
      ...[...(activeProduct.images ?? [])]
        .sort((first, second) => first.sortOrder - second.sortOrder)
        .map((image) => image.url),
      ...(activeProduct.variants ?? [])
        .filter((variant) => variant.isActive)
        .map((variant) => variant.imageUrl),
    ];

    return Array.from(new Set(gallery.filter((image): image is string => Boolean(image))));
  }, [activeProduct]);
  const safeSelectedItemPhotoIndex = activeProductImages.length
    ? selectedItemPhotoIndex % activeProductImages.length
    : 0;
  const activeProductImage = activeProductImages[safeSelectedItemPhotoIndex];

  useEffect(() => {
    if (activeBundleItemIndex >= displayBundleItems.length && displayBundleItems.length > 0) {
      setActiveBundleItemIndex(0);
    }
  }, [activeBundleItemIndex, displayBundleItems.length]);

  useEffect(() => {
    setSelectedItemPhotoIndex(0);
    setIsItemGalleryOpen(false);
  }, [activeBundleItem?.id]);

  useEffect(() => {
    if (!isItemGalleryOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsItemGalleryOpen(false);
      } else if (event.key === 'ArrowLeft' && activeProductImages.length > 1) {
        event.preventDefault();
        setSelectedItemPhotoIndex((current) => (current - 1 + activeProductImages.length) % activeProductImages.length);
      } else if (event.key === 'ArrowRight' && activeProductImages.length > 1) {
        event.preventDefault();
        setSelectedItemPhotoIndex((current) => (current + 1) % activeProductImages.length);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isItemGalleryOpen, activeBundleItem?.id, activeProductImages.length]);
  const bundlePreviewImages = bundle?.items
    .map((item) => item.product?.thumbnailUrl)
    .filter((image): image is string => !!image)
    .slice(0, 4) ?? [];

  // Calculate custom totals based on modified quantities
  const { customTotal, customFinalPrice } = useMemo(() => {
    if (!bundle) return { customTotal: 0, customFinalPrice: 0 };

    let total = 0;
    bundle.items.forEach((item) => {
      const quantity = customQuantities[item.productId] ?? item.quantity;
      const price = item.product?.prices.find((p) => p.isActive)?.sellingPrice || 0;
      total += price * quantity;
    });

    const discountAmount = (total * bundle.discountPercentage) / 100;
    const finalPrice = total - discountAmount;

    return { customTotal: total, customFinalPrice: finalPrice };
  }, [bundle, customQuantities]);

  const handleQuantityChange = (productId: string, delta: number) => {
    const currentItem = bundle?.items.find((item) => item.productId === productId);
    if (!currentItem) return;

    const currentQuantity = customQuantities[productId] ?? currentItem.quantity;
    const newQuantity = Math.max(0, currentQuantity + delta);

    setCustomQuantities((prev) => ({
      ...prev,
      [productId]: newQuantity,
    }));
  };

  const showPreviousBundleItem = () => {
    if (displayBundleItems.length < 2) return;
    setActiveBundleItemIndex((current) => (current - 1 + displayBundleItems.length) % displayBundleItems.length);
  };

  const showNextBundleItem = () => {
    if (displayBundleItems.length < 2) return;
    setActiveBundleItemIndex((current) => (current + 1) % displayBundleItems.length);
  };

  const showPreviousItemPhoto = () => {
    if (activeProductImages.length < 2) return;
    setSelectedItemPhotoIndex((current) => (current - 1 + activeProductImages.length) % activeProductImages.length);
  };

  const showNextItemPhoto = () => {
    if (activeProductImages.length < 2) return;
    setSelectedItemPhotoIndex((current) => (current + 1) % activeProductImages.length);
  };

  const handleAddToCart = async () => {
    if (!bundle) return;

    const hasCustomQuantities = Object.keys(customQuantities).length > 0;

    try {
      await addToCart.mutateAsync({
        bundleId: bundle.id,
        ...(hasCustomQuantities && { customQuantities }),
      });
      
      navigate('/cart');
    } catch (err) {
      console.error('Failed to add bundle to cart:', err);
    }
  };

  const isModified = Object.keys(customQuantities).length > 0;
  const hasItems = bundle?.items.every((item) => {
    const qty = customQuantities[item.productId] ?? item.quantity;
    return qty > 0;
  });

  if (isLoading) {
    return (
      <div className={styles.page}>
        <Container>
          <LoadingState message={t('common.loading')} fullHeight />
        </Container>
      </div>
    );
  }

  if (error || !bundle) {
    return (
      <div className={styles.page}>
        <Container>
          <ErrorState
            message={error?.message || t('error.404')}
            onRetry={() => navigate('/bundles')}
          />
        </Container>
      </div>
    );
  }

  const discount = Math.round(bundle.discountPercentage);
  const displayTotal = isModified ? customTotal : bundle.totalPrice;
  const displayFinal = isModified ? customFinalPrice : bundle.finalPrice;

  return (
    <div className={styles.page}>
      <Container>
        <button onClick={() => navigate('/bundles')} className={styles.backBtn}>
          <ArrowLeft className={styles.backIcon} />
          <span>{locale === 'ru' ? 'Все наборы' : 'Бардык топтомдор'}</span>
        </button>

        <div className={styles.content}>
          <div className={styles.imageSection}>
            {bundlePreviewImages.length ? (
              <div className={styles.bundlePreview}>
                <img src={bundle.imageUrl || bundlePreviewImages[0]} alt={translation?.name || 'Bundle'} className={styles.image} />
                {bundlePreviewImages.slice(1).map((image, index) => (
                  <span className={`${styles.previewTile} ${styles[`previewTile${index + 2}`]}`} key={`${image}-${index}`}>
                    <img src={image} alt="" loading="lazy" />
                  </span>
                ))}
              </div>
            ) : (
              <div className={styles.imagePlaceholder}>
                <Package className={styles.placeholderIcon} />
              </div>
            )}
          </div>

          <div className={styles.infoSection}>
            <span className={styles.bundleEyebrow}>{locale === 'ru' ? `ГОТОВЫЙ НАБОР · ${bundle.items.length} ТОВАРОВ` : `ДАЯР ТОПТОМ · ${bundle.items.length} ТОВАР`}</span>
            <div className={styles.header}>
              <h1 className={styles.title}>{translation?.name || 'Bundle'}</h1>
              {discount > 0 && <div className={styles.discountBadge}>{locale === 'ru' ? 'АКЦИЯ' : 'АКЦИЯ'} <span>−{discount}%</span></div>}
            </div>

            <div className={styles.priceBox}>
              <span className={styles.priceLabel}>{locale === 'ru' ? 'Цена набора' : 'Топтомдун баасы'}</span>
              <div className={styles.priceRow}>
                {discount > 0 && <div className={styles.oldPrice}>{displayTotal.toLocaleString()} сом</div>}
                <div className={styles.price}>{displayFinal.toLocaleString()} сом</div>
              </div>
              {discount > 0 && (
                <div className={styles.savings}>
                  {locale === 'ru' ? 'Вы экономите' : 'Үнөмдөө'}: {(displayTotal - displayFinal).toLocaleString()} сом
                </div>
              )}
            </div>

            <section className={styles.itemsSection} aria-label={locale === 'ru' ? 'Товары в наборе' : 'Топтомдогу товарлар'}>
              <div className={styles.itemsHeader}>
                <div>
                  <span className={styles.bundleEyebrow}>{locale === 'ru' ? 'ПОШТУЧНО ВНУТРИ НАБОРА' : 'ТОПТОМДО ӨЗҮНЧӨ'}</span>
                  <h2 className={styles.itemsTitle}>{locale === 'ru' ? 'Товары в наборе' : 'Топтомдогу товарлар'}</h2>
                </div>
                {displayBundleItems.length > 1 && (
                  <div className={styles.itemCarouselControls}>
                    <span className={styles.itemCarouselCount} aria-live="polite">
                      {safeActiveBundleItemIndex + 1} / {displayBundleItems.length}
                    </span>
                    <button type="button" className={styles.itemCarouselArrow} onClick={showPreviousBundleItem} aria-label={locale === 'ru' ? 'Предыдущий товар' : 'Мурунку товар'}>
                      <ChevronLeft aria-hidden="true" />
                    </button>
                    <button type="button" className={styles.itemCarouselArrow} onClick={showNextBundleItem} aria-label={locale === 'ru' ? 'Следующий товар' : 'Кийинки товар'}>
                      <ChevronRight aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              {activeBundleItem && activeProduct ? (
                <article className={styles.bundleProductCard} key={activeBundleItem.id}>
                  <div className={styles.bundleProductPhoto}>
                    {activeProductImage ? (
                      <button
                        type="button"
                        className={styles.bundleProductPhotoButton}
                        onClick={() => setIsItemGalleryOpen(true)}
                        aria-label={locale === 'ru' ? `Открыть фото: ${activeProductTranslation?.name || ''}` : `Сүрөттү ачуу: ${activeProductTranslation?.name || ''}`}
                      >
                        <img src={activeProductImage} alt={activeProductTranslation?.name || ''} />
                        <span className={styles.photoExpandIcon} aria-hidden="true"><Expand /></span>
                      </button>
                    ) : (
                      <div className={styles.itemImagePlaceholder}><Package aria-hidden="true" /></div>
                    )}
                    {activeProductImages.length > 1 && (
                      <div className={styles.itemPhotoCount}>{safeSelectedItemPhotoIndex + 1} / {activeProductImages.length}</div>
                    )}
                  </div>

                  <div className={styles.bundleProductInfo}>
                    <span className={styles.productPosition}>{locale === 'ru' ? `ТОВАР ${safeActiveBundleItemIndex + 1} ИЗ ${displayBundleItems.length}` : `ТОВАР ${safeActiveBundleItemIndex + 1} / ${displayBundleItems.length}`}</span>
                    <Link to={`/product/${activeProduct.slug}`} className={styles.bundleProductName}>
                      {activeProductTranslation?.name || (locale === 'ru' ? 'Товар' : 'Товар')}
                      <ArrowUpRight aria-hidden="true" />
                    </Link>
                    <div className={styles.bundleProductPrice}>{(activeProduct.prices.find((price) => price.isActive)?.sellingPrice || 0).toLocaleString()} сом</div>
                    <p className={styles.bundleProductQuantity}>
                      {locale === 'ru' ? `В набор входит: ${customQuantities[activeBundleItem.productId] ?? activeBundleItem.quantity} шт.` : `Топтомдо: ${customQuantities[activeBundleItem.productId] ?? activeBundleItem.quantity} даана`}
                    </p>

                    <div className={styles.bundleProductActions}>
                      <div className={styles.itemActions}>
                        <button type="button" onClick={() => handleQuantityChange(activeBundleItem.productId, -1)} className={styles.qtyBtn} disabled={(customQuantities[activeBundleItem.productId] ?? activeBundleItem.quantity) === 0} aria-label={locale === 'ru' ? 'Уменьшить количество' : 'Санын азайтуу'}>
                          <Minus className={styles.qtyIcon} />
                        </button>
                        <span className={styles.quantity}>{customQuantities[activeBundleItem.productId] ?? activeBundleItem.quantity}</span>
                        <button type="button" onClick={() => handleQuantityChange(activeBundleItem.productId, 1)} className={styles.qtyBtn} aria-label={locale === 'ru' ? 'Увеличить количество' : 'Санын көбөйтүү'}>
                          <Plus className={styles.qtyIcon} />
                        </button>
                      </div>
                      <Link to={`/product/${activeProduct.slug}`} className={styles.viewProductLink}>
                        {locale === 'ru' ? 'Перейти к товару' : 'Товарга өтүү'}
                        <ArrowUpRight aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              ) : (
                <p className={styles.emptyBundleItems}>{locale === 'ru' ? 'В наборе пока нет товаров.' : 'Топтомдо азырынча товар жок.'}</p>
              )}
            </section>

            {isModified && (
              <div className={styles.modifiedNote}>
                {locale === 'ru'
                  ? '✨ Вы изменили состав набора. Цена пересчитана с учётом скидки.'
                  : '✨ Сиз топтомдун курамын өзгөрттүңүз. Баасы арзандатуу менен эсептелди.'}
              </div>
            )}

            {addToCart.error && (
              <p className={styles.addToCartError} role="alert">
                {addToCart.error.message || (locale === 'ru' ? 'Не удалось добавить набор в корзину.' : 'Топтомду себетке кошуу мүмкүн болгон жок.')}
              </p>
            )}

            <button
              onClick={handleAddToCart}
              disabled={!bundle.isActive || !hasItems || addToCart.isPending}
              className={styles.addToCartBtn}
            >
              <ShoppingCart className={styles.cartIcon} />
              <span>
                {addToCart.isPending
                  ? t('common.loading')
                  : bundle.isActive
                    ? t('product.addToCart')
                    : locale === 'ru'
                      ? 'Недоступно'
                      : 'Жеткиликсиз'}
              </span>
            </button>
          </div>
        </div>
      </Container>

      {isItemGalleryOpen && activeProductImage && activeProduct && (
        <div className={styles.itemLightbox} role="dialog" aria-modal="true" aria-label={activeProductTranslation?.name || (locale === 'ru' ? 'Фото товара' : 'Товардын сүрөтү')} onClick={() => setIsItemGalleryOpen(false)}>
          <button type="button" className={styles.itemLightboxClose} onClick={() => setIsItemGalleryOpen(false)} aria-label={locale === 'ru' ? 'Закрыть фото' : 'Сүрөттү жабуу'}>
            <X aria-hidden="true" />
          </button>
          <div className={styles.itemLightboxContent} onClick={(event) => event.stopPropagation()}>
            {activeProductImages.length > 1 && (
              <button type="button" className={`${styles.itemLightboxArrow} ${styles.itemLightboxArrowLeft}`} onClick={showPreviousItemPhoto} aria-label={locale === 'ru' ? 'Предыдущее фото' : 'Мурунку сүрөт'}>
                <ChevronLeft aria-hidden="true" />
              </button>
            )}
            <img className={styles.itemLightboxImage} src={activeProductImage} alt={activeProductTranslation?.name || ''} />
            {activeProductImages.length > 1 && (
              <button type="button" className={`${styles.itemLightboxArrow} ${styles.itemLightboxArrowRight}`} onClick={showNextItemPhoto} aria-label={locale === 'ru' ? 'Следующее фото' : 'Кийинки сүрөт'}>
                <ChevronRight aria-hidden="true" />
              </button>
            )}
            {activeProductImages.length > 1 && <span className={styles.itemLightboxCounter} aria-live="polite">{safeSelectedItemPhotoIndex + 1} / {activeProductImages.length}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
