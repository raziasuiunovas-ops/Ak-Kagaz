import { Truck, MapPin, Clock } from 'lucide-react';
import { Container } from '@/components/Container';
import { BackButton } from '@/components/BackButton';
import { useLocale } from '@/contexts/LocaleContext';
import { useInfoPageMetadata } from '@/hooks/usePageMetadata';
import styles from './DeliveryPage.module.css';

export function DeliveryPage() {
  const { t } = useLocale();
  
  // Set page metadata
  useInfoPageMetadata('meta.delivery.title', 'meta.delivery.description', '/delivery');

  return (
    <div className={styles.deliveryPage}>
      <Container size="wide">
        <BackButton />
        
        {/* Hero Section */}
        <div className={styles.heroSection}>
          <div className={styles.heroContent}>
            <h1 className={styles.title}>
              {t('delivery.title')}
              <span className={styles.titleAccent}></span>
            </h1>
            <p className={styles.heroSubtitle}>
              {t('delivery.hero.subtitle')}
            </p>
            <p className={styles.shopLocation}>
              <MapPin size={16} className={styles.locationIcon} />
              {t('delivery.shopLocation')}
            </p>
          </div>
        </div>

        {/* Main Content */}
        <div className={styles.contentGrid}>
          {/* Info Panel */}
          <div className={styles.leftColumn}>
            <div className={styles.infoPanel}>
              <div className={styles.infoPanelSection}>
                <div className={styles.infoPanelIcon}>
                  <MapPin size={20} />
                </div>
                <div className={styles.infoPanelContent}>
                  <div className={styles.infoPanelLabel}>
                    {t('delivery.shopLocation')}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Detailed Information Section */}
        <div id="delivery-details" className={styles.detailsSection}>
          <div className={styles.detailsGrid}>
            <div className={styles.detailCard}>
              <div className={styles.detailCardHeader}>
                <Truck className={styles.detailIcon} />
                <h3 className={styles.detailTitle}>
                  {t('delivery.details.deliveryTitle')}
                </h3>
              </div>
              <p className={styles.detailText}>
                {t('delivery.details.deliveryDesc')}
              </p>
            </div>

            <div className={styles.detailCard}>
              <div className={styles.detailCardHeader}>
                <Clock className={styles.detailIcon} />
                <h3 className={styles.detailTitle}>
                  {t('delivery.details.timingTitle')}
                </h3>
              </div>
              <p className={styles.detailText}>
                {t('delivery.details.timingDesc')}
              </p>
            </div>
          </div>
        </div>
      </Container>
    </div>
  );
}
