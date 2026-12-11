import { Link } from 'react-router-dom';
import { ArrowRight, Gift, MapPin } from 'lucide-react';
import { Container } from '@/components/Container';
import { CategoryCard } from '@/components/CategoryCard/CategoryCard';
import { RecommendationsBlock } from '@/components/RecommendationsBlock';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { CampaignBanner } from '@/components/CampaignBanner';
import { RepeatPurchases } from '@/components/RepeatPurchases';
import { HeroSection } from '@/components/Hero';
import { ReviewsCarousel } from '@/components/ReviewsCarousel';
import { PromotionCard } from '@/components/PromotionCard';
import { BundleCard } from '@/components/BundleCard';
import { useLocale } from '@/contexts/LocaleContext';
import { usePageMetadata } from '@/hooks/usePageMetadata';
import { useActivePromotions } from '@/hooks/usePromotions';
import {
  usePersonalRecommendations,
  useGuestRecommendations,
  usePopularProducts,
  useTrendingProducts,
  useActiveCampaigns,
  useCategories,
  useProducts,
  useBundles,
} from '@/hooks';
import { useStoreInfoByKey } from '@/hooks/useStoreInfo';
import { isAuthenticated, getSessionId } from '@/utils/session';
import { usePointerTilt } from '@/hooks/usePointerTilt';
import styles from './HomePage.module.css';

export function HomePage() {
  const { t, locale } = useLocale();
  const catalogBannerRef = usePointerTilt<HTMLDivElement>(2.2);
  
  // Set page metadata with Open Graph support
  usePageMetadata({
    title: 'meta.home.title',
    description: 'meta.home.description',
    path: '/',
  });
  const authenticated = isAuthenticated();
  const sessionId = getSessionId();

  // Fetch store info
  const { data: storeInfo } = useStoreInfoByKey('main');

  // Fetch recommendations based on auth status
  const personalRecommendations = usePersonalRecommendations({
    limit: 8,
    locale,
  });

  const guestRecommendations = useGuestRecommendations({
    limit: 8,
    locale,
    sessionId,
  });

  const popularProducts = usePopularProducts({
    limit: 20,
    locale,
  });
  const publishedProducts = useProducts({ locale, status: 'ACTIVE', limit: 30 });

  const trendingProducts = useTrendingProducts({
    limit: 10,
    locale,
  });

  const activeCampaigns = useActiveCampaigns(locale);
  const categories = useCategories({ locale, isActive: true, limit: 4 });
  const bundles = useBundles({ locale, isActive: true });

  // Fetch promotions for homepage
  const { promotions: activePromotions, loading: promotionsLoading } = useActivePromotions({
    take: 8,
  });

  // Choose which recommendations to show
  const recommendations = authenticated ? personalRecommendations : guestRecommendations;
  const popularCandidates = Array.from(new Map((popularProducts.data ?? []).map((product) => [product.id, product])).values());
  const popularIds = new Set(popularCandidates.map((product) => product.id));
  const popularList = [
    ...popularCandidates,
    ...(publishedProducts.data?.data ?? []).filter((product) => !popularIds.has(product.id)),
  ].slice(0, 20);
  const popularLoading = popularProducts.isLoading || (popularList.length < 20 && publishedProducts.isLoading);
  const popularError = !popularList.length && popularProducts.error && publishedProducts.error
    ? publishedProducts.error
    : null;
  const trendingCandidates = Array.from(new Map((trendingProducts.data ?? []).map((product) => [product.id, product])).values());
  const trendingIds = new Set(trendingCandidates.map((product) => product.id));
  const popularIdSet = new Set(popularList.map((product) => product.id));
  const uniqueTrendingCandidates = trendingCandidates.filter((product) => !popularIdSet.has(product.id));
  const uniqueTrendingIds = new Set(uniqueTrendingCandidates.map((product) => product.id));
  const trendingList = [
    ...uniqueTrendingCandidates,
    ...(publishedProducts.data?.data ?? []).filter((product) =>
      !popularIdSet.has(product.id) && !uniqueTrendingIds.has(product.id) && !trendingIds.has(product.id)),
  ].slice(0, 10);
  const trendingLoading = trendingProducts.isLoading || (trendingList.length < 10 && publishedProducts.isLoading);
  const trendingError = !trendingList.length && trendingProducts.error && publishedProducts.error
    ? publishedProducts.error
    : null;

  return (
    <div className={styles.homePage}>
      {/* Hero Section */}
      <HeroSection />

      {/* Categories Section */}
      <section className={`${styles.section} ${styles.catalogSection}`}>
        <Container size="wide">
          <div ref={catalogBannerRef} className={styles.catalogBanner}>
            <div className={styles.catalogBannerContent}>
              <span className={styles.catalogEyebrow}>AK KAGAZ · {t('nav.catalog')}</span>
              <h2 className={styles.sectionTitle}>{t('home.categories.title')}</h2>
              <p className={styles.catalogDescription}>{t('home.categories.description')}</p>
            </div>
            <div className={styles.catalogBannerVisual}>
              <Link to="/catalog" className={styles.catalogBannerLink}>
                <span>{t('home.categories.viewCatalog')}</span>
                <ArrowRight className={styles.catalogBannerLinkIcon} aria-hidden="true" />
              </Link>
              <img src="/catalog/Баннер каталог товаров.png" alt="" loading="lazy" aria-hidden="true" />
            </div>
          </div>
          <div className={styles.categoriesGrid}>
            {categories.isLoading ? (
              <LoadingState message={t('common.loading')} variant="section" skeletonCount={4} />
            ) : categories.error ? (
              <ErrorState message={t('home.categories.error')} onRetry={() => void categories.refetch()} />
            ) : categories.data?.data.length ? (
              categories.data.data.slice(0, 4).map((category) => <CategoryCard key={category.id} category={category} locale={locale} />)
            ) : (
              <p>{t('home.categories.empty')}</p>
            )}
          </div>
        </Container>
      </section>

      {/* Promotional Products Section */}
      {activePromotions.length > 0 && (
        <section className={styles.section}>
          <Container size="wide">
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>
                {locale === 'ru' ? 'Акционные товары' : 'Акциялуу товарлар'}
              </h2>
              <Link to="/campaigns" className={styles.sectionLink}>
                {t('common.showAll')} <ArrowRight size={16} />
              </Link>
            </div>
            {promotionsLoading ? (
              <LoadingState message={t('common.loading')} variant="section" skeletonCount={8} />
            ) : (
              <div className={styles.promotionsGrid}>
                {activePromotions.map((promotion) => (
                  <PromotionCard key={promotion.id} promotion={promotion} variant="compact" />
                ))}
              </div>
            )}
          </Container>
        </section>
      )}

      {/* Active Campaigns */}
      {activeCampaigns.data && activeCampaigns.data.length > 0 && (
        <section className={styles.section}>
          <Container>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>
                {locale === 'ru' ? 'Акции и спецпредложения' : 'Акциялар жана атайын сунуштар'}
              </h2>
            </div>
            <div className={styles.campaignsGrid}>
              {activeCampaigns.data.slice(0, 3).map((campaign) => (
                <CampaignBanner key={campaign.id} campaign={campaign} size="medium" />
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* Popular Products Section */}
      <section className={styles.section}>
        <Container size="wide">
          <RecommendationsBlock
            title={t('home.popular.title')}
            products={popularList}
            isLoading={popularLoading}
            loadingCount={20}
            error={popularError}
            linkTo="/catalog?sort=popular"
            linkText={t('common.showMore')}
            emptyMessage={t('recommendations.empty')}
            onRetry={() => { void popularProducts.refetch(); void publishedProducts.refetch(); }}
          />
        </Container>
      </section>

      {/* Personalized Recommendations */}
      {authenticated && (
        <section className={styles.section}>
          <Container size="wide">
            <RecommendationsBlock
              title={t('recommendations.forYou')}
              products={recommendations.data}
              isLoading={recommendations.isLoading}
              error={recommendations.error}
              linkTo="/catalog"
              linkText={t('common.showMore')}
            />
          </Container>
        </section>
      )}

      {/* Repeat Purchases - for authenticated users */}
      {authenticated && (
        <section className={styles.section}>
          <Container size="wide">
            <RepeatPurchases />
          </Container>
        </section>
      )}

      {/* Trending Products */}
      <section className={styles.section}>
        <Container size="wide">
          <RecommendationsBlock
            title={t('recommendations.trending')}
            products={trendingList}
            isLoading={trendingLoading}
            loadingCount={10}
            error={trendingError}
            linkTo="/catalog?sort=trending"
            linkText={t('common.showMore')}
            emptyMessage={t('recommendations.empty')}
            onRetry={() => { void trendingProducts.refetch(); void publishedProducts.refetch(); }}
          />
        </Container>
      </section>

      {bundles.data && bundles.data.length > 0 && (
        <section className={`${styles.section} ${styles.bundlesSection}`} aria-labelledby="home-bundles-title">
          <Container size="wide">
            <div className={styles.bundlesHeader}>
              <div className={styles.bundlesHeadingContent}>
                <span className={styles.bundlesEyebrow}>
                  <Gift size={15} aria-hidden="true" />
                  {locale === 'ky' ? 'АК КАГАЗ · ДАЯР ТОПТОМДОР' : 'АК КАГАЗ · ГОТОВЫЕ НАБОРЫ'}
                </span>
                <h2 className={`${styles.sectionTitle} ${styles.bundlesTitle}`} id="home-bundles-title">
                  {locale === 'ky' ? 'Өз учуруна ылайык топтомдор' : 'Наборы к важным моментам'}
                </h2>
                <p className={styles.bundlesDescription}>
                  {locale === 'ky'
                    ? 'Мектепке, чыгармачылыкка жана майрамдарга керектүү буюмдар бир топтомдо.'
                    : 'Всё нужное для школы, творчества и праздников — уже собрано вместе.'}
                </p>
              </div>
              <Link to="/bundles" className={styles.bundlesLink}>
                {locale === 'ky' ? 'Бардык топтомдор' : 'Все наборы'}
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </div>
            <div className={styles.bundlesGrid}>
              {bundles.data.slice(0, 3).map((bundle) => (
                <BundleCard
                  key={bundle.id}
                  bundle={bundle}
                  showQuickAdd={false}
                  showIncludedProducts
                  showImageProductTiles={false}
                  variant="mosaic"
                />
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* About Section - New Design */}
      <section className={styles.aboutSection}>
        <Container size="wide">
          <div className={styles.aboutCard}>
            <div className={styles.aboutContent}>
              {/* City Badge */}
              <div className={styles.cityBadge}>
                <MapPin className={styles.cityIcon} />
                <span>{locale === 'ky' ? 'Ош шаары' : 'Город Ош'}</span>
              </div>

              {/* Title */}
              <h2 className={styles.aboutTitle}>
                {locale === 'ky' ? 'АК КАГАЗ жөнүндө' : 'АК КАГАЗ магазин'}
              </h2>

              {/* Description */}
              <p className={styles.aboutDescription}>
                {storeInfo
                  ? locale === 'ru'
                    ? storeInfo.descriptionRu
                    : storeInfo.descriptionKy
                  : locale === 'ky'
                  ? 'АК КАГАЗ — Ош шаарындагы кеңсе товарларынын заманбап интернет-дүкөнү. Биз кеңсе, окуу жана чыгармачылык үчүн сапаттуу продукциялардын кең ассортиментин сунуштайбыз.'
                  : 'АК КАГАЗ — это современный интернет-магазин канцелярских товаров в городе Ош. Мы предлагаем широкий ассортимент качественной продукции для офиса, учёбы и творчества.'}
              </p>

              {/* Button */}
              <Link to="/about" className={styles.aboutButton}>
                <span>{locale === 'ky' ? 'Дүкөн жөнүндө' : 'О магазине'}</span>
                <ArrowRight className={styles.aboutButtonIcon} />
              </Link>
            </div>

            <div className={styles.aboutImageWrapper}>
              {/* Decorative Circle */}
              <div className={styles.decorativeCircle}></div>

              {/* Store Image */}
              <div className={styles.aboutImageContainer}>
                {storeInfo?.imageUrl ? (
                  <img
                    src={
                      storeInfo.imageUrl.startsWith('http')
                        ? storeInfo.imageUrl
                        : `${import.meta.env.VITE_API_URL || 'http://localhost:4000'}${storeInfo.imageUrl}`
                    }
                    alt={locale === 'ru' ? storeInfo.titleRu : storeInfo.titleKy}
                    className={styles.aboutImage}
                    loading="lazy"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      target.style.display = 'none';
                      const placeholder = target.nextElementSibling as HTMLDivElement;
                      if (placeholder) placeholder.style.display = 'block';
                    }}
                  />
                ) : null}
                <div 
                  className={styles.aboutImagePlaceholder} 
                  style={{ display: storeInfo?.imageUrl ? 'none' : 'block' }}
                />
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* Customer Reviews Section */}
      <ReviewsCarousel />
    </div>
  );
}
