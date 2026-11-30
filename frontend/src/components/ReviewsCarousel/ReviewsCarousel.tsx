import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { reviewsApi, Review } from '@/services/reviews.api';
import styles from './ReviewsCarousel.module.css';

export function ReviewsCarousel() {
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

  const goToPrevious = () => {
    setCurrentIndex((prev) => (prev === 0 ? reviews.length - 1 : prev - 1));
  };

  const goToNext = () => {
    setCurrentIndex((prev) => (prev === reviews.length - 1 ? 0 : prev + 1));
  };

  const goToSlide = (index: number) => {
    setCurrentIndex(index);
  };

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

  if (loading) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.spinner}></div>
      </div>
    );
  }

  if (error || reviews.length === 0) {
    return null; // Не показываем секцию если нет отзывов
  }

  return (
    <section className={styles.reviewsSection}>
      <div className={styles.container}>
        <div className={styles.header}>
          <h2 className={styles.title}>Отзывы наших клиентов</h2>
          <Link to="/write-review" className={styles.writeReviewBtn}>
            Написать отзыв
          </Link>
        </div>

        <div className={styles.carouselWrapper}>
          <button
            onClick={goToPrevious}
            className={`${styles.navBtn} ${styles.navBtnPrev}`}
            aria-label="Предыдущий отзыв"
          >
            ‹
          </button>

          <div className={styles.carousel}>
            <div
              className={styles.carouselTrack}
              style={{
                transform: `translateX(-${currentIndex * 100}%)`,
              }}
            >
              {reviews.map((review) => (
                <div key={review.id} className={styles.reviewCard}>
                  <div className={styles.reviewHeader}>
                    <div className={styles.authorInfo}>
                      <div className={styles.avatar}>
                        {(review.user?.profile?.firstName?.[0] || 'А').toUpperCase()}
                      </div>
                      <div>
                        <h3 className={styles.authorName}>
                          {review.user?.profile?.firstName || 'Аноним'}{' '}
                          {review.user?.profile?.lastName || ''}
                        </h3>
                        <p className={styles.reviewDate}>{formatDate(review.createdAt)}</p>
                      </div>
                    </div>
                    {renderStars(review.rating)}
                  </div>

                  {review.title && <h4 className={styles.reviewTitle}>{review.title}</h4>}

                  {review.comment && (
                    <p className={styles.reviewComment}>{review.comment}</p>
                  )}

                  {review.verifiedPurchase && (
                    <div className={styles.verifiedBadge}>
                      <span className={styles.checkIcon}>✓</span> Проверенная покупка
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={goToNext}
            className={`${styles.navBtn} ${styles.navBtnNext}`}
            aria-label="Следующий отзыв"
          >
            ›
          </button>
        </div>

        {/* Dots indicator */}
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
