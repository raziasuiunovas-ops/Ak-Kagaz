import { useLocale } from '@/contexts/LocaleContext';
import styles from './HeroComposition.module.css';

type OptimizedHeroImageProps = {
  src: string;
  webpSrc: string;
  alt: string;
  className: string | undefined;
  fetchPriority?: 'high' | 'low' | 'auto';
};

function OptimizedHeroImage({ src, webpSrc, alt, className, fetchPriority }: OptimizedHeroImageProps) {
  return (
    <picture className={styles.imageSource}>
      <source srcSet={webpSrc} type="image/webp" />
      <img
        src={src}
        data-ambient=""
        alt={alt}
        className={className}
        decoding="async"
        fetchPriority={fetchPriority}
      />
    </picture>
  );
}

export function HeroComposition() {
  const { locale } = useLocale();
  const sticker = locale === 'ru'
    ? {
        src: '/herosection/Кремовая записка «Читай, пиши, создавай».png',
        webpSrc: '/herosection/optimized/hero-sticker-ru.webp',
        alt: 'Читай, пиши, создавай',
      }
    : {
        src: '/herosection/Наклейка «Оку, жаз, жарат!».png',
        webpSrc: '/herosection/optimized/hero-sticker-kg.webp',
        alt: 'Оку, жаз, жарат!',
      };

  return (
    <div className={styles.composition}>
      {/* Background decorative ribbon */}
      <div className={styles.ribbonLayer}>
        <OptimizedHeroImage
          src="/herosection/Атласная синяя лента в форме S.png"
          webpSrc="/herosection/optimized/hero-ribbon.webp"
          alt="Decorative ribbon"
          className={styles.ribbon}
          fetchPriority="low"
        />
      </div>

      {/* Main composition layers */}
      <div className={styles.mainLayers}>
        {/* Bottom: Platform/Podium */}
        <div className={styles.platformLayer}>
          <OptimizedHeroImage
            src="/herosection/Кремовая платформа с цветными акцентами.png"
            webpSrc="/herosection/optimized/hero-platform.webp"
            alt="Platform"
            className={styles.platform}
            fetchPriority="high"
          />
        </div>

        {/* Middle: Books stack */}
        <div className={styles.booksLayer}>
          <OptimizedHeroImage
            src="/herosection/Стопка оранжевой и синей книг.png"
            webpSrc="/herosection/optimized/hero-books.webp"
            alt="Books"
            className={styles.books}
          />
        </div>

        {/* Top: Organizer with stationery */}
        <div className={styles.organizerLayer}>
          <OptimizedHeroImage
            src="/herosection/Каталоговый стакан для канцтоваров.png"
            webpSrc="/herosection/optimized/hero-organizer.webp"
            alt="Stationery organizer"
            className={styles.organizer}
          />
        </div>
      </div>

      {/* Foreground: Sticker (language-dependent) */}
      <div className={styles.stickerLayer}>
        <OptimizedHeroImage {...sticker} className={styles.sticker} />
      </div>
    </div>
  );
}
