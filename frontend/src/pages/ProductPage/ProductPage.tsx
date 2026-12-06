import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Expand, Heart, Minus, Plus, ShoppingCart, Star, Tag, X } from 'lucide-react';
import { Container } from '@/components/Container';
import { Breadcrumbs, type BreadcrumbItem } from '@/components/Breadcrumbs';
import { BackButton } from '@/components/BackButton';
import { FrequentlyBoughtTogether } from '@/components/FrequentlyBoughtTogether';
import { RecommendationsBlock } from '@/components/RecommendationsBlock';
import { ProductReviews } from '@/components/ProductReviews/ProductReviews';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { useLocale } from '@/contexts/LocaleContext';
import { useToast } from '@/contexts/ToastContext';
import { useAddProductToCart, useFavorites, useProductBySlug, useSimilarProducts, useTrackView, useProductCampaigns, useProductReviews } from '@/hooks';
import { useProductMetadata } from '@/hooks/usePageMetadata';
import { getSessionId } from '@/utils/session';
import { getCurrentDisplayPrice } from '@/utils/productPrice';
import { getAbsoluteImageUrl } from '@/utils/metadata';
import type { ProductVariant } from '@/types';
import styles from './ProductPage.module.css';

export function ProductPage() {
  const { slug } = useParams<{ slug: string }>();
  const { t, locale } = useLocale();
  const { showToast } = useToast();
  const [quantity, setQuantity] = useState(1);
  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>();
  const [selectedTab, setSelectedTab] = useState<'description' | 'specifications' | 'reviews'>('description');
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [imageLoading, setImageLoading] = useState(true);
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);

  const { data: product, isLoading, error } = useProductBySlug(slug || '', locale);
  
  // Set page metadata for product
  const productTranslation = product?.translations.find((item) => item.locale === locale) ?? product?.translations[0];
  const productImage = product?.images?.[0]?.url ? getAbsoluteImageUrl(product.images[0].url) : undefined;
  
  useProductMetadata({
    name: productTranslation?.name ?? '',
    description: productTranslation?.description ?? productTranslation?.name ?? '',
    image: productImage,
    slug: slug || '',
  });
  const favorites = useFavorites();
  const addToCart = useAddProductToCart();
  const trackView = useTrackView();

  const similarProducts = useSimilarProducts(product?.id || '', {
    limit: 8,
    locale,
  });

  const productCampaigns = useProductCampaigns(product?.id || '', locale);
  const productReviews = useProductReviews(product?.id || '');

  const selectedVariant = product?.variants?.find((variant) => variant.id === selectedVariantId && variant.isActive);

  // Prepare gallery images before any early returns so hooks run on every render.
  const galleryImages = Array.from(new Set([
    selectedVariant?.imageUrl || product?.thumbnailUrl,
    ...(product?.images?.map((img) => img.url) || [])
  ].filter(Boolean) as string[]));

  const currentImage = galleryImages[selectedImageIndex] || product?.thumbnailUrl;

  const showPreviousPhoto = () => {
    if (galleryImages.length < 2) return;
    setSelectedImageIndex((current) => (current - 1 + galleryImages.length) % galleryImages.length);
  };

  const showNextPhoto = () => {
    if (galleryImages.length < 2) return;
    setSelectedImageIndex((current) => (current + 1) % galleryImages.length);
  };

  // Track product view
  useEffect(() => {
    if (product?.id) {
      trackView.mutate({
        productId: product.id,
        sessionId: getSessionId(),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id]);

  // Preload adjacent images
  useEffect(() => {
    if (galleryImages.length > 1) {
      const nextIndex = (selectedImageIndex + 1) % galleryImages.length;
      const prevIndex = (selectedImageIndex - 1 + galleryImages.length) % galleryImages.length;
      [galleryImages[nextIndex], galleryImages[prevIndex]].forEach((src) => {
        if (src) {
          const img = new Image();
          img.src = src;
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedImageIndex, galleryImages.length]);

  // Reset image loading when image changes
  useEffect(() => {
    setImageLoading(true);
  }, [currentImage]);

  // Reset selected image when variant changes
  useEffect(() => {
    setSelectedImageIndex(0);
  }, [selectedVariantId]);

  useEffect(() => {
    if (!isGalleryOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsGalleryOpen(false);
      } else if (event.key === 'ArrowLeft' && galleryImages.length > 1) {
        setSelectedImageIndex((current) => (current - 1 + galleryImages.length) % galleryImages.length);
      } else if (event.key === 'ArrowRight' && galleryImages.length > 1) {
        setSelectedImageIndex((current) => (current + 1) % galleryImages.length);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isGalleryOpen, galleryImages.length]);

  if (isLoading) {
    return (
      <div className={styles.productPage}>
        <Container>
          <LoadingState message={t('common.loading')} fullHeight />
        </Container>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className={styles.productPage}>
        <Container>
          <ErrorState
            message={error?.message || t('error.404')}
            onRetry={() => window.location.reload()}
          />
        </Container>
      </div>
    );
  }

  const translation = product.translations.find((tr) => tr.locale === locale) || product.translations[0];
  const priceValue = getCurrentDisplayPrice(product.prices)?.price.sellingPrice;
  const price = priceValue === undefined ? undefined : Number(priceValue);
  const localizedVariantName = (name: string) => locale === 'ky'
    ? ({ 'Зелёный': 'Жашыл', 'Красный': 'Кызыл', 'Синий': 'Көк', 'Чёрный': 'Кара', 'Розовый': 'Кызгылт', 'Голубой': 'Көгүлтүр', 'Светло-голубой': 'Ачык көк' }[name] ?? name)
    : name;
  const getVariantName = (variant: ProductVariant) =>
    locale === 'ky'
      ? variant.nameKy || localizedVariantName(variant.name)
      : variant.nameRu || variant.name;

  // Check if product is in active campaign
  const activeCampaign = productCampaigns.data?.[0];
  const campaignProduct = activeCampaign?.products.find((cp) => cp.productId === product.id);
  const campaignPrice = price === undefined ? undefined : campaignProduct?.specialPrice || (price * (100 - (campaignProduct?.discountPercentage || 0)) / 100);
  const hasDiscount = price !== undefined && !!campaignProduct && campaignPrice !== undefined && (campaignPrice < price);

  const breadcrumbs: BreadcrumbItem[] = [
    { label: t('nav.home'), path: '/' },
    { label: t('nav.catalog'), path: '/catalog' },
    ...(product.category ? [{ label: product.category.translations.find(tr => tr.locale === locale)?.name || '', path: `/catalog/${product.category.slug}` }] : []),
    { label: translation?.name || 'Product' },
  ];

  const handleQuantityChange = (delta: number) => {
    setQuantity(Math.max(1, quantity + delta));
  };

  const handleAddToCart = async () => {
    if (product.status !== 'ACTIVE' || price === undefined) return;
    try {
      await addToCart.mutateAsync({ productId: product.id, quantity });
      
      showToast({
        type: 'success',
        message: t('product.addedToCart'),
        duration: 2500,
      });
    } catch (error) {
      // Safe diagnostic logging without sensitive data
      console.error('[ProductPage] Failed to add to cart:', {
        productId: product.id,
        productSlug: product.slug,
        productStatus: product.status,
        quantity,
        errorMessage: error instanceof Error ? error.message : 'Unknown error',
      });
      
      showToast({
        type: 'error',
        message: t('product.addToCartError'),
        duration: 3000,
      });
    }
  };

  return (
    <div className={styles.productPage}>
      <Container>
        <BackButton fallback="/catalog" />
        <Breadcrumbs items={breadcrumbs} />

        <div className={styles.productGrid}>
          {/* Product Images Gallery */}
          <div className={styles.gallery}>
            <div className={styles.mainImage} aria-busy={imageLoading}>
              {currentImage ? (
                <>
                  <button
                    type="button"
                    className={styles.mainImageOpen}
                    onClick={() => setIsGalleryOpen(true)}
                    aria-label={t('product.openPhoto')}
                  >
                    <img
                      src={currentImage}
                      alt={translation?.name}
                      loading="eager"
                      fetchPriority="high"
                      decoding="async"
                      onLoad={() => setImageLoading(false)}
                      style={{
                        opacity: imageLoading ? 0 : 1,
                        transition: 'opacity 0.3s ease'
                      }}
                    />
                    <span className={styles.expandIcon} aria-hidden="true"><Expand /></span>
                  </button>
                  {imageLoading && (
                    <div className={styles.imageLoading}>
                      <LoadingState variant="inline" message={t('common.loading')} />
                    </div>
                  )}
                  {galleryImages.length > 1 && (
                    <>
                      <button
                        type="button"
                        className={`${styles.galleryArrow} ${styles.galleryArrowLeft}`}
                        onClick={showPreviousPhoto}
                        aria-label={t('product.previousPhoto')}
                      >
                        <ChevronLeft aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={`${styles.galleryArrow} ${styles.galleryArrowRight}`}
                        onClick={showNextPhoto}
                        aria-label={t('product.nextPhoto')}
                      >
                        <ChevronRight aria-hidden="true" />
                      </button>
                    </>
                  )}
                </>
              ) : (
                <div className={styles.imagePlaceholder} />
              )}
            </div>
            {galleryImages.length > 1 && (
              <div className={styles.thumbnails}>
                {galleryImages.slice(0, 4).map((imgSrc, index) => (
                  <button
                    key={index}
                    type="button"
                    className={`${styles.thumbnail} ${index === selectedImageIndex ? styles.thumbnailActive : ''}`}
                    onClick={() => setSelectedImageIndex(index)}
                  >
                    <img 
                      src={imgSrc} 
                      alt={`${translation?.name} - ${index + 1}`}
                      loading="lazy"
                      decoding="async"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Info */}
          <div className={styles.productInfo}>
            <h1 className={styles.productName}>{translation?.name}</h1>

            {!!product.variants?.filter((variant) => variant.isActive).length && (
              <div className={styles.variantSelector}>
                <p className={styles.variantLabel}>{locale === 'ru' ? 'Вариант' : 'Түрү'}</p>
                <div className={styles.variantOptions}>
                  {product.variants.filter((variant) => variant.isActive).map((variant) => (
                    <button key={variant.id} type="button" className={`${styles.variantOption} ${selectedVariantId === variant.id ? styles.variantSelected : ''}`} onClick={() => setSelectedVariantId(variant.id)} aria-pressed={selectedVariantId === variant.id}>
                      {variant.imageUrl && <img src={variant.imageUrl} alt="" />}{getVariantName(variant)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeCampaign && (
              <Link to={`/campaigns/${activeCampaign.slug}`} className={styles.campaignTag}>
                <Tag className={styles.tagIcon} />
                <span>
                  {activeCampaign.translations.find((tr) => tr.locale === locale)?.name || activeCampaign.slug}
                </span>
              </Link>
            )}
            
            <div className={styles.productMeta}>
              <div className={styles.rating}>
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={styles.star}
                    fill={(productReviews.data?.stats.averageRating ?? 0) >= i + 1 ? 'currentColor' : 'none'}
                  />
                ))}
                <span className={styles.ratingText}>
                  ({productReviews.data?.stats.count ?? 0} {t('product.reviews').toLowerCase()})
                </span>
              </div>
              <div className={styles.availability}>
                <span className={`${styles.availabilityBadge} ${product.status === 'ACTIVE' ? styles.inStock : styles.outOfStock}`}>
                  {product.status === 'ACTIVE' ? t('product.inStock') : t('product.outOfStock')}
                </span>
              </div>
            </div>

            <div className={styles.priceSection}>
              {hasDiscount && price !== undefined && (
                <p className={styles.oldPrice}>{Number(price).toLocaleString()} сом</p>
              )}
              <p className={styles.price}>{price === undefined ? t('product.priceToConfirm') : `${Number(hasDiscount ? campaignPrice : price).toLocaleString()} сом`}</p>
              {hasDiscount && campaignProduct && (
                <p className={styles.discount}>
                  {locale === 'ru' ? 'Скидка' : 'Арзандатуу'}: {campaignProduct.discountPercentage}%
                </p>
              )}
            </div>

            {translation?.shortDescription && (
              <p className={styles.shortDescription}>{translation.shortDescription}</p>
            )}

            <div className={styles.quantitySection}>
              <label className={styles.quantityLabel}>{t('common.quantity')}</label>
              <div className={styles.quantityControl}>
                <button 
                  className={styles.quantityBtn}
                  onClick={() => handleQuantityChange(-1)}
                  disabled={quantity <= 1}
                >
                  <Minus className={styles.quantityIcon} />
                </button>
                <input 
                  type="number"
                  className={styles.quantityInput}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                  min="1"
                />
                <button 
                  className={styles.quantityBtn}
                  onClick={() => handleQuantityChange(1)}
                >
                  <Plus className={styles.quantityIcon} />
                </button>
              </div>
            </div>

            <div className={styles.actions}>
              <button className={styles.addToCartBtn} onClick={() => void handleAddToCart()} disabled={product.status !== 'ACTIVE' || price === undefined || addToCart.isPending}>
                <ShoppingCart className={styles.btnIcon} />
                <span>{addToCart.isPending ? t('common.loading') : t('product.addToCart')}</span>
              </button>
              <button className={`${styles.favoriteBtn} ${favorites.isFavorite(product.id) ? styles.favoriteActive : ''}`} onClick={() => favorites.toggleFavorite(product.id)} aria-label={favorites.isFavorite(product.id) ? t('product.removeFromFavorites') : t('product.addToFavorites')} aria-pressed={favorites.isFavorite(product.id)}>
                <Heart className={styles.btnIcon} fill={favorites.isFavorite(product.id) ? 'currentColor' : 'none'} />
              </button>
            </div>
          </div>
        </div>

        {isGalleryOpen && currentImage && (
          <div
            className={styles.lightbox}
            role="dialog"
            aria-modal="true"
            aria-label={translation?.name || t('product.openPhoto')}
            onClick={() => setIsGalleryOpen(false)}
          >
            <button
              type="button"
              className={styles.lightboxClose}
              onClick={() => setIsGalleryOpen(false)}
              aria-label={t('product.closePhoto')}
            >
              <X aria-hidden="true" />
            </button>
            <div className={styles.lightboxContent} onClick={(event) => event.stopPropagation()}>
              {galleryImages.length > 1 && (
                <button
                  type="button"
                  className={`${styles.lightboxArrow} ${styles.lightboxArrowLeft}`}
                  onClick={showPreviousPhoto}
                  aria-label={t('product.previousPhoto')}
                >
                  <ChevronLeft aria-hidden="true" />
                </button>
              )}
              <img className={styles.lightboxImage} src={currentImage} alt={translation?.name || ''} />
              {galleryImages.length > 1 && (
                <button
                  type="button"
                  className={`${styles.lightboxArrow} ${styles.lightboxArrowRight}`}
                  onClick={showNextPhoto}
                  aria-label={t('product.nextPhoto')}
                >
                  <ChevronRight aria-hidden="true" />
                </button>
              )}
              <span className={styles.lightboxCounter} aria-live="polite">
                {selectedImageIndex + 1} / {galleryImages.length}
              </span>
            </div>
          </div>
        )}

        {/* Frequently Bought Together */}
        {product.status === 'ACTIVE' && (
          <div className={styles.fbtSection}>
            <FrequentlyBoughtTogether productId={product.id} currentProduct={product} />
          </div>
        )}

        {/* Product Tabs */}
        <div className={styles.tabs}>
          <div className={styles.tabsList}>
            <button 
              className={`${styles.tab} ${selectedTab === 'description' ? styles.tabActive : ''}`}
              onClick={() => setSelectedTab('description')}
            >
              {t('product.description')}
            </button>
            <button 
              className={`${styles.tab} ${selectedTab === 'specifications' ? styles.tabActive : ''}`}
              onClick={() => setSelectedTab('specifications')}
            >
              {t('product.specifications')}
            </button>
            <button 
              className={`${styles.tab} ${selectedTab === 'reviews' ? styles.tabActive : ''}`}
              onClick={() => setSelectedTab('reviews')}
            >
              {t('product.reviews')}
            </button>
          </div>

          <div className={styles.tabContent}>
            {selectedTab === 'description' && (
              <div>
                {translation?.description ? (
                  <div className={styles.description}>{translation.description}</div>
                ) : (
                  <p className={styles.placeholder}>{locale === 'ru' ? 'Описание отсутствует' : 'Сүрөттөмө жок'}</p>
                )}
              </div>
            )}
            {selectedTab === 'specifications' && (
              <div>
                <p className={styles.placeholder}>
                  {locale === 'ru' ? 'Характеристики скоро появятся' : 'Мүнөздөмөлөр жакында'}
                </p>
              </div>
            )}
            {selectedTab === 'reviews' && (
              <ProductReviews productId={product.id} returnPath={`/product/${product.slug}`} />
            )}
          </div>
        </div>

        {/* Similar Products */}
        <RecommendationsBlock
          title={t('recommendations.similar')}
          products={similarProducts.data}
          isLoading={similarProducts.isLoading}
          error={similarProducts.error}
          linkTo="/catalog"
          linkText={t('common.showMore')}
        />
      </Container>
    </div>
  );
}
