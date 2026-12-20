import { MapPin, Package, Truck, Headphones } from 'lucide-react';
import { Container } from '@/components/Container';
import { BackButton } from '@/components/BackButton';
import { useLocale } from '@/contexts/LocaleContext';
import { useInfoPageMetadata } from '@/hooks/usePageMetadata';
import { brand } from '@/config/brand';
import styles from './AboutPage.module.css';

export function AboutPage() {
  const { locale } = useLocale();
  
  // Set page metadata
  useInfoPageMetadata('meta.about.title', 'meta.about.description', '/about');

  const address = brand.locations[locale];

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
              {brand.description[locale]}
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
            <div className={styles.imagePlaceholder}><Package size={48} /></div>
          </div>
        </div>

        {/* Address Block - Compact Design */}
        <div className={styles.addressBlock}>
          <div className={styles.addressContent}>
            <div className={styles.addressHeader}>
              <MapPin className={styles.addressIcon} size={20} />
              <div>
                <h3 className={styles.addressTitle}>
                  {locale === 'ru' ? 'Адрес' : 'Дареги'}
                </h3>
                <p className={styles.addressText}>{address}</p>
              </div>
            </div>
          </div>

        </div>
      </Container>
    </div>
  );
}
