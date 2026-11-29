import { Link } from 'react-router-dom';
import { Container } from '@/components/Container';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { CampaignBanner } from '@/components/CampaignBanner';
import { useActiveCampaigns } from '@/hooks';
import { useLocale } from '@/contexts/LocaleContext';
import { usePageMetadata } from '@/hooks/usePageMetadata';
import styles from './CampaignsPage.module.css';

export function CampaignsPage() {
  const { t, locale } = useLocale();
  const activeCampaigns = useActiveCampaigns(locale);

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
          <h1 className={styles.title}>{t('campaigns.title')}</h1>
          <p className={styles.subtitle}>
            {locale === 'ru'
              ? 'Следите за нашими акциями и получайте лучшие предложения на канцтовары'
              : 'Акцияларыбызды көзөмөлдөп, кеңсе буюмдарына эң мыкты сунуштарды алыңыз'}
          </p>
        </div>

        {activeCampaigns.isLoading ? (
          <LoadingState message={t('common.loading')} />
        ) : activeCampaigns.error ? (
          <ErrorState
            message={activeCampaigns.error.message}
            onRetry={() => void activeCampaigns.refetch()}
          />
        ) : activeCampaigns.data && activeCampaigns.data.length > 0 ? (
          <>
            <div className={styles.activeSection}>
              <h2 className={styles.sectionTitle}>{t('campaigns.active')}</h2>
              <div className={styles.campaignsGrid}>
                {activeCampaigns.data.map((campaign) => (
                  <CampaignBanner key={campaign.id} campaign={campaign} size="large" />
                ))}
              </div>
            </div>
          </>
        ) : (
          <div className={styles.emptyState}>
            <p className={styles.emptyText}>
              {locale === 'ru'
                ? 'На данный момент нет активных акций. Следите за обновлениями!'
                : 'Учурда активдүү акциялар жок. Жаңылануулардан кабардар болуңуз!'}
            </p>
            <Link to="/catalog" className={styles.catalogLink}>
              {locale === 'ru' ? 'Перейти в каталог' : 'Каталогго өтүү'}
            </Link>
          </div>
        )}
      </Container>
    </div>
  );
}
