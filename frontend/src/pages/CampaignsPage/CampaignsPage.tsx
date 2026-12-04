import { Link } from 'react-router-dom';
import { Container } from '@/components/Container';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { CampaignBanner } from '@/components/CampaignBanner';
import { PromotionCard } from '@/components/PromotionCard';
import { useActiveCampaigns } from '@/hooks';
import { useActivePromotions } from '@/hooks/usePromotions';
import { useLocale } from '@/contexts/LocaleContext';
import { usePageMetadata } from '@/hooks/usePageMetadata';
import styles from './CampaignsPage.module.css';

export function CampaignsPage() {
  const { t, locale } = useLocale();
  const activeCampaigns = useActiveCampaigns(locale);
  
  // Fetch all active promotions
  const { promotions, loading: promotionsLoading, error: promotionsError, refetch: refetchPromotions } = useActivePromotions({
    take: 24, // Show 24 promotional products
  });

  // Set page metadata
  usePageMetadata({
    title: t('campaigns.title'),
    description: locale === 'ru' 
      ? 'Актуальные акции и специальные предложения в магазине АК КАГАЗ. Скидки на канцтовары для школы, офиса и творчества.' 
      : 'АК КАГАЗ дүкөнүндөгү актуалдуу акциялар жана атайын сунуштар.',
  });

  return (
    <div className={styles.campaignsPage}>
      <Container>
        <div className={styles.header}>
          <h1 className={styles.title}>
            {locale === 'ru' ? '🔥 Акции и специальные предложения' : '🔥 Акциялар жана атайын сунуштар'}
          </h1>
          <p className={styles.subtitle}>
            {locale === 'ru'
              ? 'Следите за нашими акциями и получайте лучшие предложения на канцтовары'
              : 'Акцияларыбызды көзөмөлдөп, кеңсе буюмдарына эң мыкты сунуштарды алыңыз'}
          </p>
        </div>

        {/* Promotional Products Section */}
        <div className={styles.promotionsSection}>
          <h2 className={styles.sectionTitle}>
            {locale === 'ru' ? 'Акционные товары' : 'Акциялуу товарлар'}
          </h2>
          {promotionsLoading ? (
            <LoadingState message={t('common.loading')} variant="section" skeletonCount={24} />
          ) : promotionsError ? (
            <ErrorState
              message={promotionsError}
              onRetry={() => void refetchPromotions()}
            />
          ) : promotions.length > 0 ? (
            <div className={styles.promotionsGrid}>
              {promotions.map((promotion) => (
                <PromotionCard key={promotion.id} promotion={promotion} variant="default" />
              ))}
            </div>
          ) : (
            <div className={styles.emptyState}>
              <p className={styles.emptyText}>
                {locale === 'ru'
                  ? 'На данный момент нет активных акций. Следите за обновлениями!'
                  : 'Учурда активдүү акциялар жок. Жаңылануулардан кабардар болуңуз!'}
              </p>
            </div>
          )}
        </div>

        {/* Campaign Banners Section */}
        {activeCampaigns.data && activeCampaigns.data.length > 0 && (
          <div className={styles.campaignsSection}>
            <h2 className={styles.sectionTitle}>{t('campaigns.active')}</h2>
            <div className={styles.campaignsGrid}>
              {activeCampaigns.data.map((campaign) => (
                <CampaignBanner key={campaign.id} campaign={campaign} size="large" />
              ))}
            </div>
          </div>
        )}

        {/* Empty State if no promotions or campaigns */}
        {!promotionsLoading && promotions.length === 0 && (!activeCampaigns.data || activeCampaigns.data.length === 0) && (
          <div className={styles.emptyState}>
            <Link to="/catalog" className={styles.catalogLink}>
              {locale === 'ru' ? 'Перейти в каталог' : 'Каталогго өтүү'}
            </Link>
          </div>
        )}
      </Container>
    </div>
  );
}
