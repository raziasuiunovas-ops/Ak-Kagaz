import { useMemo, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Heart, ShoppingCart } from 'lucide-react';
import type { ProductPromotion } from '@/types/promotion';
import { LoadingState } from '@/components/LoadingState';
import { useLocale } from '@/contexts/LocaleContext';
import { useToast } from '@/contexts/ToastContext';
import { useAddProductToCart, useFavorites } from '@/hooks';
import styles from './PromotionCard.module.css';

interface PromotionCardProps {
  promotion: ProductPromotion;
  variant?: 'default' | 'compact'; // compact - для главной без описания
  showQuickAdd?: boolean;
}

type ProductCardPhoto = { src: string; alt?: string };

// FORCE REBUILD - promotions link to products via productSlug
export function PromotionCard({
  promotion,
  variant = 'default',
  showQuickAdd = true,
}: PromotionCardProps) {
  const { locale, t } = useLocale();
  const { showToast } = useToast();
  const favorites = useFavorites();
  const addToCart = useAddProductToCart();
  const [photoIndex, setPhotoIndex] = useState(0);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);
  
  // Log product link for debugging
  if (process.env.NODE_ENV === 'development') {
    console.log('PromotionCard link:', `/product/${promotion.productSlug || promotion.productId}`);
  }

  const photos = useMemo(() => {
    const attached: ProductCardPhoto[] = [];
    if (promotion.thumbnailUrl) attached.push({ src: promotion.thumbnailUrl, alt: undefined });
    promotion.imageUrls.forEach((url) => attached.push({ src: url, alt: undefined }));
    const seen = new Set<string>();
    return attached.filter((photo) => {
      if (!photo.src || seen.has(photo.src)) return false;
      seen.add(photo.src);
      return true;
    });
  }, [promotion.thumbnailUrl, promotion.imageUrls]);

  const originalPrice = Number(promotion.originalPrice);
  const discountedPrice = Number(promotion.promotionalPrice);
  const discountPercent = Math.round(((originalPrice - discountedPrice) / originalPrice) * 100);
  
  const markedFavorite = favorites.isFavorite(promotion.productId);
  const favoriteLabel = markedFavorite ? t('product.removeFromFavorites') : t('product.addToFavorites');
  const canAdd = !addToCart.isPending;
  const currentPhotoIndex = photos.length ? photoIndex % photos.length : 0;
  const currentPhoto = photos[currentPhotoIndex];

  const name = locale === 'ru' ? promotion.nameRu : promotion.nameKy;
  const description = locale === 'ru' ? promotion.shortDescriptionRu : promotion.shortDescriptionKy;

  useEffect(() => {
    setImageLoaded(false);
    setImageError(false);
  }, [currentPhotoIndex, currentPhoto?.src]);

  useEffect(() => {
    if (photos.length > 1 && imageLoaded) {
      const nextIndex = (currentPhotoIndex + 1) % photos.length;
      const nextPhoto = photos[nextIndex];
      if (nextPhoto?.src) {
        const img = new Image();
        img.src = nextPhoto.src;
      }
    }
  }, [photos, currentPhotoIndex, imageLoaded]);

  const movePhoto = (offset: number) => setPhotoIndex((current) => photos.length > 1
    ? (current + offset + photos.length) % photos.length
    : 0);

  const handleToggleFavorite = async (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    try {
      await favorites.toggleFavorite(promotion.productId);
      showToast({
        type: 'success',
        message: markedFavorite ? t('product.removedFromFavorites') : t('product.addedToFavorites'),
      });
    } catch (error) {
      showToast({
        type: 'error',
        message: t('common.error'),
      });
    }
  };

  const handleAddToCart = async (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!canAdd) return;
    try {
      await addToCart.mutateAsync({ productId: promotion.productId, quantity: 1 });
      showToast({
        type: 'success',
        message: t('cart.addedToCart'),
      });
    } catch (error) {
      showToast({
        type: 'error',
        message: t('cart.addToCartError'),
      });
    }
  };

  return (
    <article className={`${styles.promotionCard} ${variant === 'compact' ? styles.compact : ''}`}>
      <Link to={`/product/${promotion.productSlug || promotion.productId}`} className={styles.link}>
        {/* Badge */}
        <div className={styles.badge}>
          <span className={styles.badgeText}>{promotion.badgeText}</span>
          <span className={styles.badgeDiscount}>-{discountPercent}%</span>
        </div>

        {/* Image Section */}
        <div className={styles.imageContainer}>
          {!imageLoaded && !imageError && (
            <div className={styles.imagePlaceholder}>
              <LoadingState />
            </div>
          )}
          {imageError && (
            <div className={styles.imagePlaceholder}>
              <div className={styles.imageErrorState}>
                <span className={styles.imageErrorIcon}>📷</span>
                <span className={styles.imageErrorText}>{t('common.imageLoadError')}</span>
              </div>
            </div>
          )}
          {currentPhoto && (
            <img
              key={currentPhotoIndex}
              src={currentPhoto.src}
              alt={currentPhoto.alt || name}
              className={`${styles.image} ${imageLoaded ? styles.imageLoaded : ''}`}
              loading="lazy"
              onLoad={() => setImageLoaded(true)}
              onError={() => { setImageError(true); setImageLoaded(false); }}
            />
          )}
          
          {/* Photo Navigation */}
          {photos.length > 1 && imageLoaded && (
            <div className={styles.photoNav}>
              <button
                type="button"
                onClick={(e) => { e.preventDefault(); movePhoto(-1); }}
                className={styles.photoNavButton}
                aria-label={t('product.previousPhoto')}
              >
                <ChevronLeft aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={(e) => { e.preventDefault(); movePhoto(1); }}
                className={styles.photoNavButton}
                aria-label={t('product.nextPhoto')}
              >
                <ChevronRight aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Quick Actions */}
          <div className={styles.quickActions}>
            <button
              type="button"
              onClick={handleToggleFavorite}
              className={`${styles.quickActionButton} ${markedFavorite ? styles.favorited : ''}`}
              aria-label={favoriteLabel}
              title={favoriteLabel}
            >
              <Heart fill={markedFavorite ? 'currentColor' : 'none'} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Content Section */}
        <div className={styles.content}>
          <h3 className={styles.title}>{name}</h3>
          {variant !== 'compact' && description && (
            <p className={styles.description}>{description}</p>
          )}
          
          {/* Price */}
          <div className={styles.priceBlock}>
            <span className={styles.originalPrice}>{originalPrice.toFixed(2)} {t('common.currency')}</span>
            <span className={styles.discountedPrice}>{discountedPrice.toFixed(2)} {t('common.currency')}</span>
          </div>

          {/* Quick Add to Cart */}
          {showQuickAdd && (
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={!canAdd}
              className={styles.addToCartButton}
              aria-label={t('cart.addToCart')}
            >
              <ShoppingCart aria-hidden="true" />
              <span>{t('cart.addToCart')}</span>
            </button>
          )}
        </div>
      </Link>
    </article>
  );
}
