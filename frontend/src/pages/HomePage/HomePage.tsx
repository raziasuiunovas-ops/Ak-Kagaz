import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { loadPublicStorefrontSnapshot } from '@/app/publicStorefrontCache';
import { useCompactViewport } from '@/hooks/useCompactViewport';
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
import { DeferredHomeSection } from '@/components/DeferredHomeSection/DeferredHomeSection';
import { useLocale } from '@/contexts/LocaleContext';
import { usePageMetadata } from '@/hooks/usePageMetadata';
import { useActivePromotions } from '@/hooks/usePromotions';
import {
  usePersonalRecommendations,
  usePopularProducts,
  useTrendingProducts,
  useActiveCampaigns,
  useCategories,
  useProducts,
  useBundles,
} from '@/hooks';
import { isAuthenticated } from '@/utils/session';
import { usePointerTilt } from '@/hooks/usePointerTilt';
import styles from './HomePage.module.css';
import { brand } from '@/config/brand';

export function HomePage() {
  const [loadSections, setLoadSections] = useState(false);
  useEffect(() => {
    // Start section requests immediately after the first paint.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const frame = window.requestAnimationFrame(() => {
      timer = setTimeout(() => setLoadSections(true), 0);
    });
    return () => {
      window.cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, []);
  const { t, locale } = useLocale();
  const compact = useCompactViewport();
  const [showAllPromotions, setShowAllPromotions] = useState(false);
  const queryClient = useQueryClient();
  useEffect(() => loadPublicStorefrontSnapshot(queryClient, locale), [queryClient, locale]);
  const catalogBannerRef = usePointerTilt<HTMLDivElement>(2.2);
  
  // Set page metadata with Open Graph support
  usePageMetadata({
    title: 'meta.home.title',
    description: 'meta.home.description',
    path: '/',
  });
  const authenticated = isAuthenticated();

  // Fetch recommendations based on auth status
  const personalRecommendations = usePersonalRecommendations({
    enabled: loadSections && authenticated,
    limit: 8,
    locale,
  });

  const popularProducts = usePopularProducts({
    enabled: loadSections,
    limit: 20,
    locale,
  });
  const publishedProducts = useProducts({ locale, status: 'ACTIVE', limit: 30, enabled: loadSections });

  const trendingProducts = useTrendingProducts({
    enabled: loadSections,
    limit: 10,
    locale,
  });

  const activeCampaigns = useActiveCampaigns(locale, loadSections);
  const categories = useCategories({ locale, isActive: true, limit: 4 });
  const bundles = useBundles({ locale, isActive: true, enabled: loadSections });

  // Fetch promotions for homepage
  const { promotions: activePromotions, loading: promotionsLoading } = useActivePromotions({
    take: 8,
    enabled: loadSections,
  });

  // Choose which recommendations to show
  const recommendations = personalRecommendations;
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
              <span className={styles.catalogEyebrow}>{brand.name} · {t('nav.catalog')}</span>
              <h2 className={styles.sectionTitle}>{t('home.categories.title')}</h2>
              <p className={styles.catalogDescription}>{t('home.categories.description')}</p>
            </div>
            <div className={styles.catalogBannerVisual}>
              <Link to="/catalog" className={styles.catalogBannerLink}>
                <span>{t('home.categories.viewCatalog')}</span>
                <ArrowRight className={styles.catalogBannerLinkIcon} aria-hidden="true" />
              </Link>
              <picture>
                <source media="(max-width: 768px)" srcSet="/catalog/catalog-banner-720.webp" />
                <img src="/catalog/catalog-banner-1200.webp" width={1200} height={676}
                  alt="" loading="lazy" decoding="async" fetchPriority="low" aria-hidden="true" />
              </picture>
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
        <DeferredHomeSection estimatedHeight={680} title={locale === 'ru' ? 'Акционные товары' : 'Акциялуу товарлар'}>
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
                {(compact && !showAllPromotions ? activePromotions.slice(0, 4) : activePromotions).map((promotion) => (
                  <PromotionCard key={promotion.id} promotion={promotion} variant="compact" />
                ))}
              </div>
            )}
            {compact && activePromotions.length > 4 && !showAllPromotions && (
              <button type="button" className={styles.morePromotions} onClick={() => setShowAllPromotions(true)}>
                {t('common.showMore')}
              </button>
            )}
          </Container>
        </section>
        </DeferredHomeSection>
      )}

      {/* Active Campaigns */}
      {activeCampaigns.data && activeCampaigns.data.length > 0 && (
        <DeferredHomeSection estimatedHeight={300} title={locale === 'ru' ? 'Акции и спецпредложения' : 'Акциялар жана атайын сунуштар'}>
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
        </DeferredHomeSection>
      )}

      {/* Popular Products Section */}
      <DeferredHomeSection estimatedHeight={680} title={t('home.popular.title')}>
      <section className={styles.section}>
        <Container size="wide">
          <RecommendationsBlock
            title={t('home.popular.title')}
            products={popularList}
            isLoading={popularLoading}
            loadingCount={8}
            initialCount={compact ? 4 : 8}
            error={popularError}
            linkTo="/catalog?sort=popular"
            linkText={t('common.showMore')}
            emptyMessage={t('recommendations.empty')}
            onRetry={() => { void popularProducts.refetch(); void publishedProducts.refetch(); }}
          />
        </Container>
      </section>
      </DeferredHomeSection>

      {/* Personalized Recommendations */}
      {authenticated && (
        <DeferredHomeSection estimatedHeight={680} title={t('recommendations.forYou')}>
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
        </DeferredHomeSection>
      )}

      {/* Repeat Purchases - for authenticated users */}
      {authenticated && (
        <DeferredHomeSection estimatedHeight={500} title={locale === 'ru' ? 'Повторить покупки' : 'Кайра сатып алуу'}>
        <section className={styles.section}>
          <Container size="wide">
            <RepeatPurchases />
          </Container>
        </section>
        </DeferredHomeSection>
      )}

      {/* Trending Products */}
      <DeferredHomeSection estimatedHeight={680} title={t('recommendations.trending')}>
      <section className={styles.section}>
        <Container size="wide">
          <RecommendationsBlock
            title={t('recommendations.trending')}
            products={trendingList}
            isLoading={trendingLoading}
            loadingCount={6}
            initialCount={compact ? 4 : 6}
            error={trendingError}
            linkTo="/catalog?sort=trending"
            linkText={t('common.showMore')}
            emptyMessage={t('recommendations.empty')}
            onRetry={() => { void trendingProducts.refetch(); void publishedProducts.refetch(); }}
          />
        </Container>
      </section>
      </DeferredHomeSection>

      {bundles.data && bundles.data.length > 0 && (
        <DeferredHomeSection estimatedHeight={420} title={locale === 'ky' ? 'Даяр топтомдор' : 'Готовые наборы'}>
        <section className={`${styles.section} ${styles.bundlesSection}`} aria-labelledby="home-bundles-title">
          <Container size="wide">
            <div className={styles.bundlesHeader}>
              <div className={styles.bundlesHeadingContent}>
                <span className={styles.bundlesEyebrow}>
                  <Gift size={15} aria-hidden="true" />
                  {locale === 'ky' ? `${brand.name} · ДАЯР ТОПТОМДОР` : `${brand.name} · ГОТОВЫЕ НАБОРЫ`}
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
        </DeferredHomeSection>
      )}

      {/* About Section - New Design */}
      <DeferredHomeSection estimatedHeight={420} title={locale === 'ky' ? 'Дүкөн жөнүндө' : 'О магазине'}>
      <section className={styles.aboutSection}>
        <Container size="wide">
          <div className={styles.aboutCard}>
            <div className={styles.aboutContent}>
              {/* City Badge */}
              <div className={styles.cityBadge}>
                <MapPin className={styles.cityIcon} />
                <span>{brand.city[locale]}</span>
              </div>

              {/* Title */}
              <h2 className={styles.aboutTitle}>
                {locale === 'ky' ? `${brand.name} жөнүндө` : `Магазин ${brand.name}`}
              </h2>

              {/* Description */}
              <p className={styles.aboutDescription}>
                {brand.description[locale]}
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
                <div className={styles.aboutImagePlaceholder} />
              </div>
            </div>
          </div>
        </Container>
      </section>
      </DeferredHomeSection>

      {/* Customer Reviews Section */}
      <DeferredHomeSection estimatedHeight={400} title={locale === 'ky' ? 'Сатып алуучулардын пикирлери' : 'Отзывы покупателей'}>
        <ReviewsCarousel />
      </DeferredHomeSection>
    </div>
  );
}
