import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { reviewsApi, Review } from '@/services/reviews.api';
import { useLocale } from '@/contexts/LocaleContext';
import styles from './ReviewsCarousel.module.css';

export function ReviewsCarousel() {
  const { t } = useLocale();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadReviews();
  }, []);

  const loadReviews = async () => {
    try {
      setLoading(true);
      const data = await reviewsApi.getApprovedReviews(10);
      setReviews(data);
    } catch (err) {
      setError('Не удалось загрузить отзывы');
      console.error('Failed to load reviews:', err);
    } finally {
      setLoading(false);
    }
  };

  const goToNext = useCallback(() => {
    setCurrentIndex((prev) => (prev === reviews.length - 1 ? 0 : prev + 1));
  }, [reviews.length]);

  const goToPrevious = () => {
    setCurrentIndex((prev) => (prev === 0 ? reviews.length - 1 : prev - 1));
  };

  const goToSlide = (index: number) => {
    setCurrentIndex(index);
  };

  // Автоплей каждые 6 секунд
  useEffect(() => {
    if (reviews.length === 0) return;
    
    const interval = setInterval(() => {
      goToNext();
    }, 6000);

    return () => clearInterval(interval);
  }, [reviews.length, goToNext]);

  const renderStars = (rating: number) => {
    return (
      <div className={styles.stars}>
        {[1, 2, 3, 4, 5].map((star) => (
          <span key={star} className={star <= rating ? styles.starFilled : styles.starEmpty}>
            ★
          </span>
        ))}
      </div>
    );
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  // Определяем размер карточки на основе длины комментария
  const getCardSize = (comment: string | null) => {
    if (!comment) return styles.small;
    const length = comment.length;
    if (length < 100) return styles.small;
    if (length < 200) return styles.medium;
    return styles.large;
  };

  if (loading) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.spinner}></div>
      </div>
    );
  }

  if (error || reviews.length === 0) {
    return null;
  }

  // Получаем индексы для отображения (предыдущий, текущий, следующий)
  const getPrevIndex = () => (currentIndex === 0 ? reviews.length - 1 : currentIndex - 1);
  const getNextIndex = () => (currentIndex === reviews.length - 1 ? 0 : currentIndex + 1);
  
  const prevReview = reviews[getPrevIndex()];
  const currentReview = reviews[currentIndex];
  const nextReview = reviews[getNextIndex()];

  if (!currentReview) return null;

  return (
    <section className={styles.reviewsSection}>
      <div className={styles.container}>
        <div className={styles.header}>
          <h2 className={styles.title}>{t('home.reviews.title')}</h2>
          <Link to="/write-review" className={styles.writeReviewBtn}>
            {t('reviews.writeReview')}
          </Link>
        </div>

        <div className={styles.carouselWrapper}>
          {/* Навигационные стрелки */}
          <button
            onClick={goToPrevious}
            className={`${styles.navBtn} ${styles.navBtnPrev}`}
            aria-label="Предыдущий отзыв"
          >
            ‹
          </button>

          <div className={styles.carousel}>
            {/* Левый заблюренный отзыв */}
            {reviews.length > 1 && prevReview && (
              <div className={`${styles.reviewCard} ${styles.sideCard} ${styles.leftCard} ${getCardSize(prevReview.comment)}`}>
                <div className={styles.blur}>
                  <div className={styles.reviewHeader}>
                    <div className={styles.authorInfo}>
                      <div className={styles.avatar}>
                        {(prevReview.authorName?.[0] || 'А').toUpperCase()}
                      </div>
                      <div>
                        <h3 className={styles.authorName}>
                          {prevReview.authorName || 'Аноним'}
                        </h3>
                        <p className={styles.reviewDate}>{formatDate(prevReview.createdAt)}</p>
                      </div>
                    </div>
                    {renderStars(prevReview.rating)}
                  </div>
                  {prevReview.title && <h4 className={styles.reviewTitle}>{prevReview.title}</h4>}
                  {prevReview.comment && <p className={styles.reviewComment}>{prevReview.comment}</p>}
                  <div className={styles.reviewFooter}>
                    {prevReview.source && (
                      <div className={styles.sourceBadge}>
                        <span className={styles.sourceIcon}>
                          {prevReview.source === '2ГИС' && '🗺️'}
                          {prevReview.source === 'Google' && '🔍'}
                          {prevReview.source === 'Яндекс' && 'Я'}
                          {prevReview.source === 'Instagram' && '📷'}
                          {prevReview.source === 'Facebook' && 'f'}
                          {prevReview.source === 'Вживую' && '👤'}
                          {!['2ГИС', 'Google', 'Яндекс', 'Instagram', 'Facebook', 'Вживую'].includes(prevReview.source) && '💬'}
                        </span>
                        {prevReview.source}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Центральный активный отзыв */}
            <div className={`${styles.reviewCard} ${styles.activeCard} ${getCardSize(currentReview.comment)}`}>
              <div className={styles.reviewHeader}>
                <div className={styles.authorInfo}>
                  <div className={styles.avatar}>
                    {(currentReview.authorName?.[0] || 'А').toUpperCase()}
                  </div>
                  <div>
                    <h3 className={styles.authorName}>
                      {currentReview.authorName || 'Аноним'}
                    </h3>
                    <p className={styles.reviewDate}>{formatDate(currentReview.createdAt)}</p>
                  </div>
                </div>
                {renderStars(currentReview.rating)}
              </div>

              {currentReview.title && (
                <h4 className={styles.reviewTitle}>{currentReview.title}</h4>
              )}

              {currentReview.comment && (
                <p className={styles.reviewComment}>{currentReview.comment}</p>
              )}

              {/* Footer - источник и проверенная покупка */}
              <div className={styles.reviewFooter}>
                {currentReview.source && (
                  <div className={styles.sourceBadge}>
                    <span className={styles.sourceIcon}>
                      {currentReview.source === '2ГИС' && '🗺️'}
                      {currentReview.source === 'Google' && '🔍'}
                      {currentReview.source === 'Яндекс' && 'Я'}
                      {currentReview.source === 'Instagram' && '📷'}
                      {currentReview.source === 'Facebook' && 'f'}
                      {currentReview.source === 'Вживую' && '👤'}
                      {!['2ГИС', 'Google', 'Яндекс', 'Instagram', 'Facebook', 'Вживую'].includes(currentReview.source) && '💬'}
                    </span>
                    {currentReview.source}
                  </div>
                )}

                {currentReview.verifiedPurchase && (
                  <div className={styles.verifiedBadge}>
                    <span className={styles.checkIcon}>✓</span> Проверенная покупка
                  </div>
                )}
              </div>
            </div>

            {/* Правый заблюренный отзыв */}
            {reviews.length > 2 && nextReview && (
              <div className={`${styles.reviewCard} ${styles.sideCard} ${styles.rightCard} ${getCardSize(nextReview.comment)}`}>
                <div className={styles.blur}>
                  <div className={styles.reviewHeader}>
                    <div className={styles.authorInfo}>
                      <div className={styles.avatar}>
                        {(nextReview.authorName?.[0] || 'А').toUpperCase()}
                      </div>
                      <div>
                        <h3 className={styles.authorName}>
                          {nextReview.authorName || 'Аноним'}
                        </h3>
                        <p className={styles.reviewDate}>{formatDate(nextReview.createdAt)}</p>
                      </div>
                    </div>
                    {renderStars(nextReview.rating)}
                  </div>
                  {nextReview.title && <h4 className={styles.reviewTitle}>{nextReview.title}</h4>}
                  {nextReview.comment && <p className={styles.reviewComment}>{nextReview.comment}</p>}
                  <div className={styles.reviewFooter}>
                    {nextReview.source && (
                      <div className={styles.sourceBadge}>
                        <span className={styles.sourceIcon}>
                          {nextReview.source === '2ГИС' && '🗺️'}
                          {nextReview.source === 'Google' && '🔍'}
                          {nextReview.source === 'Яндекс' && 'Я'}
                          {nextReview.source === 'Instagram' && '📷'}
                          {nextReview.source === 'Facebook' && 'f'}
                          {nextReview.source === 'Вживую' && '👤'}
                          {!['2ГИС', 'Google', 'Яндекс', 'Instagram', 'Facebook', 'Вживую'].includes(nextReview.source) && '💬'}
                        </span>
                        {nextReview.source}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            onClick={goToNext}
            className={`${styles.navBtn} ${styles.navBtnNext}`}
            aria-label="Следующий отзыв"
          >
            ›
          </button>
        </div>

        {/* Индикаторы (точки) */}
        <div className={styles.dotsContainer}>
          {reviews.map((_, index) => (
            <button
              key={index}
              onClick={() => goToSlide(index)}
              className={`${styles.dot} ${index === currentIndex ? styles.dotActive : ''}`}
              aria-label={`Перейти к отзыву ${index + 1}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
