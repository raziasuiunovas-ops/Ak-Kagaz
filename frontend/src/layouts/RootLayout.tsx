import { Outlet, useLocation } from 'react-router-dom';
import { Suspense } from 'react';
import { LoadingState } from '@/components/LoadingState';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { MobileBottomNav } from '@/components/MobileBottomNav';
import { AIAssistantLauncher } from '@/components/AIAssistant/AIAssistantLauncher';
import { ScrollToTop } from '@/components/ScrollToTop';
import { BackButton } from '@/components/BackButton';
import { MouseSpotlight } from '@/components/MouseSpotlight/MouseSpotlight';
import { useLocale } from '@/contexts/LocaleContext';
import styles from './RootLayout.module.css';

export function RootLayout() {
  const location = useLocation();
  const { t } = useLocale();
  const path = location.pathname;
  const pageHasBackButton = path === '/catalog' || path.startsWith('/catalog/') || path.startsWith('/product/') || path === '/cart' || path === '/favorites' || path === '/checkout' || path === '/profile' || path === '/profile/orders' || path === '/profile/settings' || ['/about', '/contacts', '/delivery', '/installment', '/terms', '/privacy'].includes(path);
  const fallback = path.startsWith('/product/') || path.startsWith('/catalog/') ? '/catalog' : path === '/checkout' ? '/cart' : path === '/profile/orders' ? '/profile' : '/';
  
  // Скрыть Header, Footer, AI-чат, Scroll to Top и кнопку назад на страницах авторизации
  const isAuthPage = path === '/login' || path === '/register' || path === '/admin/verify-2fa';

  return (
    <div className={styles.root}>
      <MouseSpotlight />
      {!isAuthPage && <Header />}

      <main className={styles.main}>
        {!isAuthPage && path !== '/' && !pageHasBackButton && <div className={styles.routeBack}><BackButton fallback={fallback} label={t('common.back')} /></div>}
        <Suspense fallback={<LoadingState variant="section" skeletonCount={4} />}>
          <Outlet />
        </Suspense>
      </main>

      {!isAuthPage && <Footer />}
      {!isAuthPage && <MobileBottomNav />}
      {!isAuthPage && <AIAssistantLauncher />}
      {!isAuthPage && <ScrollToTop />}
    </div>
  );
}
