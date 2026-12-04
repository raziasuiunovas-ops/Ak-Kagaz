import { Truck, MapPin, CreditCard, Clock, ChevronRight, Package, Banknote } from 'lucide-react';
import { Container } from '@/components/Container';
import { BackButton } from '@/components/BackButton';
import { useLocale } from '@/contexts/LocaleContext';
import { useInfoPageMetadata } from '@/hooks/usePageMetadata';
import styles from './DeliveryPage.module.css';

export function DeliveryPage() {
  const { t } = useLocale();
  
  // Set page metadata
  useInfoPageMetadata('meta.delivery.title', 'meta.delivery.description', '/delivery');

  // Smooth scroll to details section
  const scrollToDetails = () => {
    const detailsSection = document.getElementById('delivery-details');
    if (detailsSection) {
      detailsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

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
          
          <div className={styles.heroIllustration}>
            <div className={styles.illustrationContainer}>
              <img 
                src="/delivery/Зимний горный маршрут с навигационными акцентами.png" 
                alt="Background"
                className={styles.backgroundImage}
              />
              <img 
                src="/delivery/Оранжево-синий грузовик АК КАГАЗ.png" 
                alt="AK KAGAZ Delivery Truck"
                className={styles.truckImage}
              />
            </div>
          </div>
        </div>

        {/* Three Info Cards */}
        <div className={styles.infoCards}>
          <div className={styles.infoCard}>
            <div className={styles.infoCardIcon}>
              <Truck size={24} />
            </div>
            <h3 className={styles.infoCardTitle}>
              {t('delivery.card.nationwide')}
            </h3>
            <p className={styles.infoCardDesc}>
              {t('delivery.card.nationwide.desc')}
            </p>
          </div>

          <div className={styles.infoCard}>
            <div className={styles.infoCardIcon}>
              <Package size={24} />
            </div>
            <h3 className={styles.infoCardTitle}>
              {t('delivery.card.pickup')}
            </h3>
            <p className={styles.infoCardDesc}>
              {t('delivery.card.pickup.desc')}
            </p>
          </div>

          <div className={styles.infoCard}>
            <div className={styles.infoCardIcon}>
              <CreditCard size={24} />
            </div>
            <h3 className={styles.infoCardTitle}>
              {t('delivery.card.payment')}
            </h3>
            <p className={styles.infoCardDesc}>
              {t('delivery.card.payment.desc')}
            </p>
          </div>
        </div>

        {/* Bottom Info Panel */}
        <div className={styles.infoPanel}>
          <div className={styles.infoPanelSection}>
            <div className={styles.infoPanelIcon}>
              <MapPin size={20} />
            </div>
            <div className={styles.infoPanelContent}>
              <div className={styles.infoPanelLabel}>
                {t('delivery.info.minOrder')}
              </div>
              <div className={styles.infoPanelValue}>
                {t('delivery.info.minOrderValue')}
              </div>
            </div>
          </div>

          <div className={styles.infoPanelDivider}></div>

          <div className={styles.infoPanelSection}>
            <div className={styles.infoPanelIcon}>
              <Banknote size={20} />
            </div>
            <div className={styles.infoPanelContent}>
              <div className={styles.infoPanelLabel}>
                {t('delivery.info.paymentMethods')}
              </div>
              <div className={styles.infoPanelMethods}>
                <span className={styles.paymentMethod}>{t('delivery.info.cash')}</span>
                <span className={styles.methodDot}>•</span>
                <span className={styles.paymentMethod}>{t('delivery.info.cards')}</span>
                <span className={styles.methodDot}>•</span>
                <span className={styles.paymentMethod}>{t('delivery.info.transfers')}</span>
              </div>
            </div>
          </div>

          <button 
            className={styles.scrollButton}
            onClick={scrollToDetails}
            aria-label="Scroll to details"
          >
            <ChevronRight size={20} />
          </button>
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
                <Package className={styles.detailIcon} />
                <h3 className={styles.detailTitle}>
                  {t('delivery.details.pickupTitle')}
                </h3>
              </div>
              <p className={styles.detailText}>
                {t('delivery.details.pickupDesc')}
              </p>
            </div>

            <div className={styles.detailCard}>
              <div className={styles.detailCardHeader}>
                <CreditCard className={styles.detailIcon} />
                <h3 className={styles.detailTitle}>
                  {t('delivery.details.paymentTitle')}
                </h3>
              </div>
              <p className={styles.detailText}>
                {t('delivery.details.paymentDesc')}
              </p>
            </div>

            <div className={styles.detailCard}>
              <div className={styles.detailCardHeader}>
                <MapPin className={styles.detailIcon} />
                <h3 className={styles.detailTitle}>
                  {t('delivery.details.minOrderTitle')}
                </h3>
              </div>
              <p className={styles.detailText}>
                {t('delivery.details.minOrderDesc')}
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
