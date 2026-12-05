import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Heart, Minus, Plus, ShoppingCart } from 'lucide-react';
import { Container } from '@/components/Container';
import { Breadcrumbs, type BreadcrumbItem } from '@/components/Breadcrumbs';
import { BackButton } from '@/components/BackButton';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { useLocale } from '@/contexts/LocaleContext';
import { useToast } from '@/contexts/ToastContext';
import { useAddProductToCart, useFavorites } from '@/hooks';
import { usePromotionById } from '@/hooks/usePromotions';
import { usePageMetadata } from '@/hooks/usePageMetadata';
import { getAbsoluteImageUrl } from '@/utils/metadata';
import styles from './PromotionDetailPage.module.css';

export function PromotionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t, locale } = useLocale();
  const { showToast } = useToast();
  const [quantity, setQuantity] = useState(1);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [imageLoading, setImageLoading] = useState(true);

  const { promotion, loading, error } = usePromotionById(id || '');
  
  // Set page metadata
  const promotionName = promotion ? (locale === 'ru' ? promotion.nameRu : promotion.nameKy) : '';
  const promotionDescription = promotion ? (locale === 'ru' ? promotion.descriptionRu : promotion.descriptionKy) : '';
  const promotionImage = promotion?.thumbnailUrl ? getAbsoluteImageUrl(promotion.thumbnailUrl) : undefined;
  
  usePageMetadata({
    title: promotionName,
    description: promotionDescription || promotionName,
    image: promotionImage,
  });

  const favorites = useFavorites();
  const addToCart = useAddProductToCart();

  if (loading) {
    return (
      <div className={styles.promotionPage}>
        <Container>
          <LoadingState message={t('common.loading')} fullHeight />
        </Container>
      </div>
    );
  }

  if (error || !promotion) {
    return (
      <div className={styles.promotionPage}>
        <Container>
          <ErrorState
            message={error || t('error.404')}
            onRetry={() => navigate('/campaigns')}
          />
        </Container>
      </div>
    );
  }

  const name = locale === 'ru' ? promotion.nameRu : promotion.nameKy;
  const description = locale === 'ru' ? promotion.descriptionRu : promotion.descriptionKy;
  const shortDescription = locale === 'ru' ? promotion.shortDescriptionRu : promotion.shortDescriptionKy;
  
  const originalPrice = Number(promotion.originalPrice);
  const discountedPrice = Number(promotion.promotionalPrice);
  const discountPercent = Math.round(((originalPrice - discountedPrice) / originalPrice) * 100);

  // Prepare gallery images
  const galleryImages = [
    promotion.thumbnailUrl,
    ...promotion.imageUrls
  ].filter(Boolean) as string[];

  const currentImage = galleryImages[selectedImageIndex];

  // Reset image loading when image changes
  useEffect(() => {
    setImageLoading(true);
  }, [currentImage]);

  const breadcrumbs: BreadcrumbItem[] = [
    { label: t('nav.home'), path: '/' },
    { label: locale === 'ru' ? 'Акции' : 'Акциялар', path: '/campaigns' },
    { label: name },
  ];

  const handleQuantityChange = (delta: number) => {
    setQuantity(Math.max(1, quantity + delta));
  };

  const handleAddToCart = async () => {
    try {
      await addToCart.mutateAsync({ productId: promotion.productId, quantity });
      
      showToast({
        type: 'success',
        message: t('product.addedToCart'),
        duration: 2500,
      });
    } catch (error) {
      console.error('[PromotionDetailPage] Failed to add to cart:', {
        promotionId: promotion.id,
        productId: promotion.productId,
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

  const isFavorite = favorites.isFavorite(promotion.productId);

  return (
    <div className={styles.promotionPage}>
      <Container>
        <BackButton fallback="/campaigns" />
        <Breadcrumbs items={breadcrumbs} />

        <div className={styles.promotionGrid}>
          {/* Promotion Images Gallery */}
          <div className={styles.gallery}>
            {/* Badge */}
            <div className={styles.badge}>
              <span className={styles.badgeText}>{promotion.badgeText}</span>
              <span className={styles.badgeDiscount}>-{discountPercent}%</span>
            </div>

            <div className={styles.mainImage} aria-busy={imageLoading}>
              {currentImage ? (
                <>
                  <img 
                    src={currentImage} 
                    alt={name}
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                    onLoad={() => setImageLoading(false)}
                    style={{
                      opacity: imageLoading ? 0 : 1,
                      transition: 'opacity 0.3s ease'
                    }}
                  />
                  {imageLoading && (
                    <div className={styles.imageLoading}>
                      <LoadingState variant="inline" message={t('common.loading')} />
                    </div>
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
                      alt={`${name} - ${index + 1}`}
                      loading="lazy"
                      decoding="async"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Promotion Info */}
          <div className={styles.promotionInfo}>
            <h1 className={styles.promotionName}>{name}</h1>

            {shortDescription && (
              <p className={styles.shortDescription}>{shortDescription}</p>
            )}

            <div className={styles.priceSection}>
              <p className={styles.oldPrice}>{originalPrice.toLocaleString()} {t('common.currency')}</p>
              <p className={styles.price}>{discountedPrice.toLocaleString()} {t('common.currency')}</p>
              <p className={styles.discount}>
                {locale === 'ru' ? 'Скидка' : 'Арзандатуу'}: {discountPercent}%
              </p>
            </div>

            {promotion.endDate && (
              <div className={styles.validity}>
                <p className={styles.validityLabel}>
                  {locale === 'ru' ? 'Акция действует до:' : 'Акция бул мөөнөткө чейин жарактуу:'}
                </p>
                <p className={styles.validityDate}>
                  {new Date(promotion.endDate).toLocaleDateString(locale === 'ru' ? 'ru-RU' : 'ky-KG', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </p>
              </div>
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
              <button 
                className={styles.addToCartBtn} 
                onClick={() => void handleAddToCart()} 
                disabled={addToCart.isPending}
              >
                <ShoppingCart className={styles.btnIcon} />
                <span>{addToCart.isPending ? t('common.loading') : t('product.addToCart')}</span>
              </button>
              <button 
                className={`${styles.favoriteBtn} ${isFavorite ? styles.favoriteActive : ''}`} 
                onClick={() => favorites.toggleFavorite(promotion.productId)} 
                aria-label={isFavorite ? t('product.removeFromFavorites') : t('product.addToFavorites')} 
                aria-pressed={isFavorite}
              >
                <Heart className={styles.btnIcon} fill={isFavorite ? 'currentColor' : 'none'} />
              </button>
            </div>

            <Link to={`/product/${promotion.productSlug || promotion.productId}`} className={styles.viewProductLink}>
              {locale === 'ru' ? 'Посмотреть полную информацию о товаре' : 'Товар жөнүндө толук маалымат'}
            </Link>
          </div>
        </div>

        {/* Description Section */}
        {description && (
          <div className={styles.descriptionSection}>
            <h2 className={styles.sectionTitle}>
              {locale === 'ru' ? 'Описание акции' : 'Акция жөнүндө'}
            </h2>
            <div className={styles.description}>{description}</div>
          </div>
        )}
      </Container>
    </div>
  );
}
