import { Link } from 'react-router-dom';
import { ArrowRight, ShoppingCart, Package } from 'lucide-react';
import type { Bundle } from '@/types';
import { useLocale } from '@/contexts/LocaleContext';
import { productThumbnail } from '@/utils/productThumbnail';
import styles from './BundleCard.module.css';

interface BundleCardProps {
  bundle: Bundle;
  onAddToCart?: (bundleId: string) => void;
  showQuickAdd?: boolean;
  showIncludedProducts?: boolean;
  showImageProductTiles?: boolean;
  variant?: 'default' | 'featured' | 'mosaic' | 'mosaicFeatured';
}

export function BundleCard({ bundle, onAddToCart, showQuickAdd = true, showIncludedProducts = false, showImageProductTiles = true, variant = 'default' }: BundleCardProps) {
  const { locale, t } = useLocale();

  const translation = bundle.translations.find((tr) => tr.locale === locale) || bundle.translations[0];

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onAddToCart?.(bundle.id);
  };

  const itemsCount = bundle.items.reduce((sum, item) => sum + item.quantity, 0);
  const discount = Math.round(bundle.discountPercentage);
  const isFeatured = variant === 'featured' || variant === 'mosaicFeatured';
  const variantClass = variant === 'featured'
    ? styles.featuredCard
    : variant === 'mosaic'
      ? styles.mosaicCard
      : variant === 'mosaicFeatured'
        ? `${styles.featuredCard} ${styles.mosaicFeaturedCard}`
        : '';
  const previewImages = bundle.items
    .map((item) => item.product?.thumbnailUrl)
    .filter((image): image is string => !!image)
    .slice(0, 4);

  return (
    <Link to={`/bundles/${bundle.slug}`} className={`${styles.card} ${variantClass} ${showIncludedProducts ? styles.withIncludedProducts : ''}`}>
      <div className={styles.imageContainer}>
        {previewImages.length ? (
          <div className={styles.bundlePreview} aria-label={translation?.name || 'Bundle'}>
            <img src={productThumbnail(bundle.imageUrl || previewImages[0] || '')} alt={translation?.name || 'Bundle'} className={styles.image} loading="lazy" decoding="async" />
            {showImageProductTiles && previewImages.slice(1).map((image, index) => (
              <span className={`${styles.previewTile} ${styles[`previewTile${index + 2}`]}`} key={`${image}-${index}`}>
                <img src={productThumbnail(image)} alt="" loading="lazy" decoding="async" />
              </span>
            ))}
          </div>
        ) : (
          <div className={styles.imagePlaceholder}>
            <Package className={styles.placeholderIcon} />
          </div>
        )}

        {discount > 0 && (
          <div className={styles.discountBadge}>{locale === 'ru' ? 'АКЦИЯ' : 'АКЦИЯ'} <span>−{discount}%</span></div>
        )}

        {!bundle.isActive && (
          <div className={styles.inactiveBadge}>
            {locale === 'ru' ? 'Недоступно' : 'Жеткиликсиз'}
          </div>
        )}
      </div>

      <div className={styles.content}>
        <div className={styles.header}>
          <h3 className={styles.name}>{translation?.name || 'Bundle'}</h3>
          <div className={styles.itemsCount}>
            {itemsCount} {locale === 'ru' ? 'товаров' : 'товар'}
          </div>
        </div>

        {showIncludedProducts && bundle.items.length > 0 && (
          <div className={styles.includedProducts} role="list" aria-label={locale === 'ru' ? 'Товары в наборе' : 'Топтомдогу товарлар'}>
            {bundle.items
              .slice()
              .sort((first, second) => first.sortOrder - second.sortOrder)
              .map((item) => {
                const product = item.product;
                if (!product) return null;

                const productTranslation = product.translations.find((itemTranslation) => itemTranslation.locale === locale)
                  || product.translations[0];
                const productName = productTranslation?.name || product.slug;
                const productImage = product.thumbnailUrl
                  || [...(product.images ?? [])].sort((first, second) => first.sortOrder - second.sortOrder)[0]?.url;

                return (
                  <span className={styles.includedProduct} key={item.id} role="listitem" title={`${productName} × ${item.quantity}`}>
                    <span className={styles.includedProductImage}>
                      {productImage ? <img src={productThumbnail(productImage)} alt="" loading="lazy" decoding="async" /> : <Package aria-hidden="true" />}
                    </span>
                    <span className={styles.includedProductName}>{productName}</span>
                  </span>
                );
              })}
          </div>
        )}

        <div className={styles.footer}>
          <div className={styles.priceContainer}>
            {discount > 0 && (
              <span className={styles.oldPrice}>{bundle.totalPrice.toLocaleString()} сом</span>
            )}
            <span className={styles.price}>{bundle.finalPrice.toLocaleString()} сом</span>
            {discount > 0 && (
              <span className={styles.savings}>
                {locale === 'ru' ? 'Экономия' : 'Үнөмдөө'}: {(bundle.totalPrice - bundle.finalPrice).toLocaleString()} сом
              </span>
            )}
          </div>

          {showQuickAdd && onAddToCart && bundle.isActive && (
            <button onClick={handleAddToCart} className={styles.addToCartBtn} aria-label="Add bundle to cart">
              <ShoppingCart className={styles.cartIcon} />
              <span>{t('product.addToCart')}</span>
            </button>
          )}

          {isFeatured && (
            <span className={styles.viewBundle}>
              <span>{locale === 'ru' ? 'Смотреть набор' : 'Топтомду көрүү'}</span>
              <ArrowRight size={17} aria-hidden="true" />
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
