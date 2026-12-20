import { useState, useEffect, useRef, memo, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Play, Shield, Truck, Heart, Sparkles } from 'lucide-react';
import { useLocale } from '@/contexts/LocaleContext';
import { HeroComposition } from './HeroComposition';
import styles from './HeroSection.module.css';

// Rotating phrases for animated heading
const HERO_PHRASES = {
  ru: ['Учебы', 'Творчества', 'Работы', 'Вдохновения', 'Дома', 'Детей'],
  ky: ['Окуу', 'Чыгармачылык', 'Иш', 'Шыктануу', 'Үй', 'Балдар'],
};

export const HeroSection = memo(function HeroSection() {
  const heroRef = useRef<HTMLElement>(null);
  const [isInView, setIsInView] = useState(true);
  const { locale } = useLocale();
  const navigate = useNavigate();
  const [currentPhraseIndex, setCurrentPhraseIndex] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);

  const phrases = HERO_PHRASES[locale as keyof typeof HERO_PHRASES] || HERO_PHRASES.ru;

  // Handler for About navigation
  const handleAboutClick = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    navigate('/about');
  }, [navigate]);

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry) setIsInView(entry.isIntersecting);
    });
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  // Rotate phrases while the heading is visible.
  useEffect(() => {
    if (!isInView) {
      setIsAnimating(false);
      return;
    }
    let timeout: ReturnType<typeof setTimeout>;
    const interval = setInterval(() => {
      setIsAnimating(true);
      
      timeout = setTimeout(() => {
        setCurrentPhraseIndex((prev) => (prev + 1) % phrases.length);
        setIsAnimating(false);
      }, 400);
    }, 3500);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [phrases.length, isInView]);

  return (
    <section ref={heroRef} className={styles.hero} data-offscreen={!isInView || undefined}>
      <div className={styles.container}>
        <div className={styles.content}>
          {/* Left Column - Content */}
          <div className={styles.leftColumn}>
            {/* Badge */}
            <div className={styles.badge}>
              <span className={styles.badgeIcon}>
                <Sparkles size={16} aria-hidden="true" />
              </span>
              <span className={styles.badgeText}>
                {locale === 'ru' ? 'Канцелярия оптом · Бишкек' : 'Кеңсе буюмдары дүңүнөн · Бишкек'}
              </span>
            </div>

            {/* Animated Heading */}
            <h1 className={styles.heading}>
              {locale === 'ru' ? (
                <>
                  Канцелярия оптом для <span className={`${styles.headingAnimated} ${isAnimating ? styles.headingAnimating : ''}`}>{phrases[currentPhraseIndex]}</span>
                </>
              ) : (
                <>
                  <span className={`${styles.headingAnimated} ${isAnimating ? styles.headingAnimating : ''}`}>{phrases[currentPhraseIndex]}</span> үчүн баары бир жерде
                </>
              )}
            </h1>

            {/* Subtitle */}
            <p className={styles.subtitle}>
              {locale === 'ru'
                ? 'Оптовые поставки канцелярских товаров из Бишкека. Выбирайте товары в каталоге с доставкой по Кыргызстану.'
                : 'Бишкектен кеңсе буюмдарын дүңүнөн сатып алыңыз. Каталогдогу товарларды Кыргызстан боюнча жеткиребиз.'}
            </p>

            {/* CTA Buttons */}
            <div className={styles.actions}>
              <Link to="/catalog" className={styles.primaryButton}>
                <span>{locale === 'ru' ? 'Перейти в каталог' : 'Каталогго өтүү'}</span>
                <ArrowRight size={20} className={styles.buttonIcon} />
              </Link>

              <Link 
                to="/about" 
                className={styles.secondaryButton}
                onClick={handleAboutClick}
              >
                <Play size={18} className={styles.playIcon} />
                <span>{locale === 'ru' ? 'Узнать больше' : 'Көбүрөөк билүү'}</span>
              </Link>
            </div>

            {/* Trust Indicators */}
            <div className={styles.benefits}>
              <div className={styles.benefit}>
                <div className={styles.benefitIcon}>
                  <Shield size={20} />
                </div>
                <span className={styles.benefitText}>
                  {locale === 'ru' ? 'Высокое качество' : 'Жогорку сапат'}
                </span>
              </div>

              <div className={styles.benefit}>
                <div className={styles.benefitIcon}>
                  <Truck size={20} />
                </div>
                <span className={styles.benefitText}>
                  {locale === 'ru' ? 'Удобная доставка' : 'Ыңгайлуу жеткирүү'}
                </span>
              </div>

              <div className={styles.benefit}>
                <div className={styles.benefitIcon}>
                  <Heart size={20} />
                </div>
                <span className={styles.benefitText}>
                  {locale === 'ru' ? 'Забота о клиентах' : 'Кардарларга камкордук'}
                </span>
              </div>
            </div>
          </div>

          {/* Right Column - Stationery Composition */}
          <div className={styles.rightColumn}>
            <HeroComposition />
          </div>
        </div>
      </div>

      {/* Decorative Background Elements */}
      <div className={styles.backgroundDecor}>
        <div className={styles.decorCircle1}></div>
        <div className={styles.decorCircle2}></div>
        <div className={styles.decorCircle3}></div>
        <div className={styles.kyrgyzLetters}></div>
      </div>
    </section>
  );
});
