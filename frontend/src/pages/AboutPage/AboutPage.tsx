import { Package, Truck, CreditCard, HeadphonesIcon } from 'lucide-react';
import { Container } from '@/components/Container';
import { BackButton } from '@/components/BackButton';
import { useLocale } from '@/contexts/LocaleContext';
import { useInfoPageMetadata } from '@/hooks/usePageMetadata';
import { useStoreInfoByKey } from '@/hooks/useStoreInfo';
import styles from './AboutPage.module.css';

export function AboutPage() {
  const { t, locale } = useLocale();
  
  // Set page metadata
  useInfoPageMetadata('meta.about.title', 'meta.about.description', '/about');

  // Fetch store info
  const { data: storeInfo } = useStoreInfoByKey('main');

  return (
    <div className={styles.aboutPage}>
      <Container size="narrow">
        <BackButton />
        <h1 className={styles.title}>{t('about.title')}</h1>

        <div className={styles.content}>
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {storeInfo ? (locale === 'ru' ? storeInfo.titleRu : storeInfo.titleKy) : 'О нас'}
            </h2>
            <p className={styles.text}>
              {storeInfo
                ? locale === 'ru'
                  ? storeInfo.descriptionRu
                  : storeInfo.descriptionKy
                : 'АК КАГАЗ — это современный интернет-магазин канцелярских товаров в городе Ош, Кыргызстан.'}
            </p>
            {storeInfo && (
              <>
                {storeInfo.address && (
                  <p className={styles.text}>
                    <strong>Адрес:</strong> {storeInfo.address}
                  </p>
                )}
                {storeInfo.phone && (
                  <p className={styles.text}>
                    <strong>Телефон:</strong> {storeInfo.phone}
                  </p>
                )}
                {storeInfo.email && (
                  <p className={styles.text}>
                    <strong>Email:</strong> {storeInfo.email}
                  </p>
                )}
                {storeInfo.workingHours && (
                  <p className={styles.text}>
                    <strong>Часы работы:</strong> {storeInfo.workingHours}
                  </p>
                )}
              </>
            )}
          </section>

          <div className={styles.imageSection}>
            {storeInfo?.imageUrl ? (
              <img
                src={
                  storeInfo.imageUrl.startsWith('http')
                    ? storeInfo.imageUrl
                    : `${import.meta.env.VITE_API_URL || 'http://localhost:4000'}${storeInfo.imageUrl}`
                }
                alt={locale === 'ru' ? storeInfo.titleRu : storeInfo.titleKy}
                className={styles.storeImage}
                onError={(e) => {
                  // Fallback если изображение не загрузилось
                  const target = e.target as HTMLImageElement;
                  target.style.display = 'none';
                  const placeholder = target.nextElementSibling as HTMLDivElement;
                  if (placeholder) placeholder.style.display = 'block';
                }}
              />
            ) : null}
            <div 
              className={styles.imagePlaceholder} 
              style={{ display: storeInfo?.imageUrl ? 'none' : 'block' }}
            />
          </div>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Наши преимущества</h2>
            <div className={styles.features}>
              <div className={styles.feature}>
                <div className={styles.featureIcon}>
                  <Package className={styles.icon} />
                </div>
                <div className={styles.featureContent}>
                  <h3 className={styles.featureTitle}>Широкий ассортимент</h3>
                  <p className={styles.featureText}>
                    Большой выбор канцелярских товаров для любых нужд
                  </p>
                </div>
              </div>

              <div className={styles.feature}>
                <div className={styles.featureIcon}>
                  <Truck className={styles.icon} />
                </div>
                <div className={styles.featureContent}>
                  <h3 className={styles.featureTitle}>Доставка по Кыргызстану</h3>
                  <p className={styles.featureText}>
                    Доставка по всему Кыргызстану; стоимость зависит от адреса
                  </p>
                </div>
              </div>

              <div className={styles.feature}>
                <div className={styles.featureIcon}>
                  <CreditCard className={styles.icon} />
                </div>
                <div className={styles.featureContent}>
                  <h3 className={styles.featureTitle}>Рассрочка</h3>
                  <p className={styles.featureText}>
                    Удобная система оплаты в рассрочку
                  </p>
                </div>
              </div>

              <div className={styles.feature}>
                <div className={styles.featureIcon}>
                  <HeadphonesIcon className={styles.icon} />
                </div>
                <div className={styles.featureContent}>
                  <h3 className={styles.featureTitle}>Поддержка</h3>
                  <p className={styles.featureText}>
                    Профессиональная консультация и помощь
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>
      </Container>
    </div>
  );
}
