import { MapPin, Package, Truck, Headphones, Map, Navigation } from 'lucide-react';
import { Container } from '@/components/Container';
import { BackButton } from '@/components/BackButton';
import { useLocale } from '@/contexts/LocaleContext';
import { useInfoPageMetadata } from '@/hooks/usePageMetadata';
import { useStoreInfoByKey } from '@/hooks/useStoreInfo';
import styles from './AboutPage.module.css';

export function AboutPage() {
  const { locale } = useLocale();
  
  // Set page metadata
  useInfoPageMetadata('meta.about.title', 'meta.about.description', '/about');

  // Fetch store info
  const { data: storeInfo } = useStoreInfoByKey('main');

  // Get address based on locale
  const address = locale === 'ru' 
    ? (storeInfo?.addressRu || storeInfo?.address || 'Улица Аскар Шакиров, 258, город Ош, Кыргызстан')
    : (storeInfo?.addressKy || 'Аскар Шакиров көчөсү, 258, Ош шаары');

  // Links for maps
  const twoGisUrl = storeInfo?.twoGisUrl || 'https://2gis.kg/osh/search/Аскар%20Шакиров%2C%20258';
  const googleMapsUrl = storeInfo?.googleMapsUrl || 'https://www.google.com/maps/search/?api=1&query=Улица%20Аскар%20Шакиров%2C%20258%2C%20Ош%2C%20Кыргызстан';
  const googleMapsDirectionsUrl = storeInfo?.googleMapsDirectionsUrl || 'https://www.google.com/maps/dir/?api=1&destination=Улица%20Аскар%20Шакиров%2C%20258%2C%20Ош%2C%20Кыргызстан';

  const features = [
    {
      icon: Package,
      titleRu: 'Качественные товары',
      titleKy: 'Сапаттуу товарлар',
      descriptionRu: 'Широкий ассортимент канцелярских товаров',
      descriptionKy: 'Кеңири ассортимент канцелярдык товарлар',
    },
    {
      icon: Truck,
      titleRu: 'Удобная доставка',
      titleKy: 'Ыңгайлуу жеткирүү',
      descriptionRu: 'Доставка по всему Кыргызстану',
      descriptionKy: 'Бүткүл Кыргызстан боюнча жеткирүү',
    },
    {
      icon: Headphones,
      titleRu: 'Хорошая поддержка',
      titleKy: 'Жакшы колдоо',
      descriptionRu: 'Профессиональная консультация',
      descriptionKy: 'Профессионалдуу консультация',
    },
  ];

  return (
    <div className={styles.aboutPage}>
      {/* Декоративные элементы */}
      <div className={styles.decorLeft1}></div>
      <div className={styles.decorLeft2}></div>
      <div className={styles.decorRight1}></div>
      <div className={styles.decorRight2}></div>

      <Container size="wide">
        <BackButton />

        {/* Main Content Section */}
        <div className={styles.mainSection}>
          {/* Left: Text and Features */}
          <div className={styles.leftContent}>
            <div className={styles.headerBlock}>
              <h1 className={styles.title}>
                {locale === 'ru' ? 'О магазине' : 'Дүкөн жөнүндө'}
              </h1>
              <div className={styles.titleUnderline}></div>
            </div>

            <p className={styles.description}>
              {storeInfo
                ? locale === 'ru'
                  ? storeInfo.descriptionRu
                  : storeInfo.descriptionKy
                : locale === 'ru'
                ? 'АК КАГАЗ — это современный интернет-магазин канцелярских товаров в городе Ош, Кыргызстан.'
                : 'АК КАГАЗ — Ош шаарындагы заманбап интернет-дүкөн.'}
            </p>

            {/* Features */}
            <div className={styles.features}>
              {features.map((feature, index) => (
                <div key={index} className={styles.featureCard}>
                  <div className={styles.featureIcon}>
                    <feature.icon />
                  </div>
                  <div className={styles.featureText}>
                    <h3 className={styles.featureTitle}>
                      {locale === 'ru' ? feature.titleRu : feature.titleKy}
                    </h3>
                    <p className={styles.featureDesc}>
                      {locale === 'ru' ? feature.descriptionRu : feature.descriptionKy}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Store Image */}
          <div className={styles.rightContent}>
            {storeInfo?.imageUrl ? (
              <div className={styles.imageWrapper}>
                <img
                  src={
                    storeInfo.imageUrl.startsWith('http')
                      ? storeInfo.imageUrl
                      : `${import.meta.env.VITE_API_URL || 'http://localhost:4000'}${storeInfo.imageUrl}`
                  }
                  alt={locale === 'ru' ? storeInfo.titleRu : storeInfo.titleKy}
                  className={styles.storeImage}
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.style.display = 'none';
                  }}
                />
              </div>
            ) : (
              <div className={styles.imagePlaceholder}>
                <MapPin size={48} />
              </div>
            )}
          </div>
        </div>

        {/* Address Block */}
        <div className={styles.addressBlock}>
          <div className={styles.addressLeft}>
            <div className={styles.mapIllustration}>
              <MapPin className={styles.mapIcon} />
            </div>
          </div>

          <div className={styles.addressContent}>
            <h3 className={styles.addressTitle}>
              {locale === 'ru' ? 'Адрес' : 'Дареги'}
            </h3>
            <p className={styles.addressText}>{address}</p>
          </div>

          <div className={styles.addressDivider}></div>

          <div className={styles.mapsLinks}>
            <p className={styles.mapsLabel}>
              {locale === 'ru' ? 'Найдите нас' : 'Бизди табыңыз'}
            </p>
            <div className={styles.mapsButtons}>
              <a
                href={twoGisUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.mapButton}
              >
                <MapPin className={styles.mapButtonIcon} size={16} />
                2ГИС
              </a>
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.mapButton}
              >
                <Map className={styles.mapButtonIcon} size={16} />
                Google Maps
              </a>
            </div>
          </div>

          <a
            href={googleMapsDirectionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.directionsButton}
            title={locale === 'ru' ? 'Как добраться' : 'Кантип жетсе болот?'}
          >
            <Navigation size={20} />
          </a>
        </div>
      </Container>
    </div>
  );
}
