import { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Container } from '@/components/Container';
import { LoadingState } from '@/components/LoadingState';
import { useLocale } from '@/contexts/LocaleContext';
import { usePromotionById } from '@/hooks/usePromotions';
import styles from './PromotionDetailPage.module.css';

export function PromotionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { locale } = useLocale();

  const { promotion, loading } = usePromotionById(id || '');

  useEffect(() => {
    if (promotion) {
      // Redirect to product page
      const slug = promotion.productSlug || promotion.productId;
      navigate(`/product/${slug}`, { replace: true });
    } else if (!loading && !promotion) {
      // No promotion found, go to campaigns
      navigate('/campaigns', { replace: true });
    }
  }, [promotion, loading, navigate]);

  return (
    <div className={styles.promotionPage}>
      <Container>
        <LoadingState message={locale === 'ru' ? 'Перенаправление...' : 'Багыттоо...'} fullHeight />
      </Container>
    </div>
  );
}
