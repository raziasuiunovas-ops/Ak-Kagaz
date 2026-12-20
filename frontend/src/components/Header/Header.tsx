import { useState, useEffect, useCallback, useLayoutEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Heart, ShoppingCart, User, ChevronDown, Menu } from 'lucide-react';
import { isAuthenticated } from '@/hooks/useAuth';
import { NavigationMenu } from './NavigationMenu';
import { LanguageSwitcher } from './LanguageSwitcher';
import { ThemeSwitcher } from './ThemeSwitcher';
import { SearchBar } from './SearchBar';
import { useLocale } from '@/contexts/LocaleContext';
import { useCart } from '@/hooks';
import styles from './Header.module.css';
import { BrandMark } from '@/components/BrandMark/BrandMark';
import { brand } from '@/config/brand';

export function Header() {
  const navigate = useNavigate();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setIsMenuOpen(false), []);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const { t, locale } = useLocale();
  const cart = useCart();
  const cartCount = cart.data?.totalItems ?? 0;

  useLayoutEffect(() => {
    const shell = document.getElementById('boot-shell');
    if (!shell) return;
    if (shell.dataset.open === 'true') setIsMenuOpen(true);
    shell.remove();
    document.body.classList.remove('boot-menu-open');
  }, []);

  const handleProfileClick = () => {
    navigate(isAuthenticated() ? '/profile' : '/login');
  };

  // Track scroll for header effects
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 768px)');
    let lastScrolled = false;
    const handleScroll = () => {
      if (!desktop.matches) return;
      const next = window.scrollY > 20;
      if (next !== lastScrolled) {
        lastScrolled = next;
        setIsScrolled(next);
      }
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Swipe gesture handling for mobile menu
  useEffect(() => {
    let touchStartX = 0;
    let touchStartY = 0;
    let touchEndX = 0;
    let touchEndY = 0;

    const handleTouchStart = (e: TouchEvent) => {
      const touch = e.changedTouches[0];
      if (touch) {
        touchStartX = touch.screenX;
        touchStartY = touch.screenY;
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      const touch = e.changedTouches[0];
      if (touch) {
        touchEndX = touch.screenX;
        touchEndY = touch.screenY;
        handleSwipe();
      }
    };

    const handleSwipe = () => {
      const deltaX = touchEndX - touchStartX;
      const deltaY = touchEndY - touchStartY;

      if (Math.abs(deltaX) > Math.abs(deltaY)) {
        if (touchStartX < 50 && deltaX > 50 && !isMenuOpen) {
          setIsMenuOpen(true);
        } else if (deltaX < -50 && isMenuOpen) {
          setIsMenuOpen(false);
        }
      }
    };

    const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    
    if (isTouchDevice) {
      document.addEventListener('touchstart', handleTouchStart);
      document.addEventListener('touchend', handleTouchEnd);

      return () => {
        document.removeEventListener('touchstart', handleTouchStart);
        document.removeEventListener('touchend', handleTouchEnd);
      };
    }

    return undefined;
  }, [isMenuOpen]);

  return (
    <header className={`${styles.header} ${isScrolled ? styles.headerScrolled : ''}`}>
      <div className={styles.headerContainer}>
        <div className={styles.wrapper}>
            {/* Left Section - Logo */}
            <div className={styles.leftSection}>
              <button
                className={styles.mobileMenuButton}
                onClick={() => setIsMenuOpen(true)}
                aria-label={t('header.menu')}
                aria-expanded={isMenuOpen}
              >
                <Menu size={24} />
              </button>

              <Link to="/" className={styles.logoLink}>
                <div className={styles.logoImage}>
                  <BrandMark />
                </div>
                <span className={styles.logoText}>{brand.name}</span>
              </Link>
            </div>

            {/* Center Section - Desktop Navigation */}
            <nav className={styles.centerSection}>
              <Link to="/catalog" className={styles.navLink}>
                <span>{locale === 'ru' ? 'Каталог' : 'Каталог'}</span>
                <ChevronDown size={16} className={styles.navIcon} />
              </Link>
              <Link to="/campaigns" className={styles.navLink}>
                {locale === 'ru' ? 'Акции' : 'Акциялар'}
              </Link>
              <Link to="/about" className={styles.navLink}>
                {locale === 'ru' ? 'О магазине' : 'Дүкөн жөнүндө'}
              </Link>
              <Link to="/delivery" className={styles.navLink}>
                {locale === 'ru' ? 'Доставка' : 'Жеткирүү'}
              </Link>
              <Link to="/contacts" className={styles.navLink}>
                {locale === 'ru' ? 'Контакты' : 'Байланыштар'}
              </Link>
            </nav>

            {/* Right Section - Actions */}
            <div className={styles.rightSection}>
              <button
                className={styles.iconButton}
                onClick={() => setIsSearchOpen(true)}
                aria-label={t('common.search')}
              >
                <Search size={20} />
              </button>

              <div className={styles.settingsActions}>
                <LanguageSwitcher />
                <ThemeSwitcher />
              </div>

              <div className={styles.accountActions}>
                <Link to="/favorites" className={styles.iconButton} aria-label={t('nav.favorites')}>
                  <Heart size={20} />
                </Link>

                <Link to="/cart" className={`${styles.iconButton} ${styles.cartIconButton}`} aria-label={cartCount ? `${t('nav.cart')}, ${cartCount}` : t('nav.cart')}>
                  <ShoppingCart size={20} />
                  {cartCount > 0 && <span className={styles.cartCountBadge} aria-hidden="true">{cartCount > 99 ? '99+' : cartCount}</span>}
                </Link>

                <button
                  onClick={handleProfileClick}
                  className={styles.iconButton}
                  aria-label={t('nav.profile')}
                >
                  <User size={20} />
                </button>
              </div>
            </div>
          </div>
        </div>
    

      {/* Navigation Menu (Sidebar for mobile) */}
      <NavigationMenu isOpen={isMenuOpen} onClose={closeMenu} />

      {/* Search Overlay */}
      {isSearchOpen && <SearchBar onClose={() => setIsSearchOpen(false)} />}
    </header>
  );
}
