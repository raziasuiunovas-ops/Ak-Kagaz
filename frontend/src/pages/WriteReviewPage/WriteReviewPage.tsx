import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Container } from '@/components/Container';
import { reviewsApi } from '@/services/reviews.api';
import { useLocale } from '@/contexts/LocaleContext';
import styles from './WriteReviewPage.module.css';

export function WriteReviewPage() {
  const navigate = useNavigate();
  const { t } = useLocale();
  const [formData, setFormData] = useState({
    authorName: '',
    rating: 5,
    title: '',
    comment: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.authorName.trim()) {
      setError(t('reviews.errorName'));
      return;
    }

    if (!formData.comment.trim()) {
      setError(t('reviews.errorComment'));
      return;
    }

    try {
      setLoading(true);
      setError(null);
      await reviewsApi.createReview({
        authorName: formData.authorName,
        rating: formData.rating,
        title: formData.title || undefined,
        comment: formData.comment,
      });
      setSuccess(true);
      setTimeout(() => {
        navigate('/');
      }, 3000);
    } catch (err) {
      setError(t('reviews.errorGeneral'));
      console.error('Failed to create review:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRatingChange = (rating: number) => {
    setFormData((prev) => ({ ...prev, rating }));
  };

  const getRatingText = (rating: number) => {
    const ratings: Record<number, string> = {
      5: t('reviews.ratingExcellent'),
      4: t('reviews.ratingGood'),
      3: t('reviews.ratingAverage'),
      2: t('reviews.ratingPoor'),
      1: t('reviews.ratingVeryPoor'),
    };
    return ratings[rating] || '';
  };

  if (success) {
    return (
      <div className={styles.page}>
        <Container>
          <div className={styles.successContainer}>
            <div className={styles.successIcon}>
              <svg width="80" height="80" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="40" cy="40" r="40" fill="#10b981"/>
                <path d="M25 40L35 50L55 30" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <h1 className={styles.successTitle}>{t('reviews.successTitle')}</h1>
            <p className={styles.successMessage}>
              {t('reviews.successMessage')}
            </p>
            <p className={styles.redirectMessage}>
              {t('reviews.redirectMessage')}
            </p>
            <button onClick={() => navigate('/')} className={styles.backButton}>
              {t('reviews.backToHome')}
            </button>
          </div>
        </Container>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <Container>
        <div className={styles.content}>
          <div className={styles.header}>
            <h1 className={styles.title}>{t('reviews.title')}</h1>
            <p className={styles.subtitle}>
              {t('reviews.subtitle')}
            </p>
          </div>

          <form onSubmit={handleSubmit} className={styles.form}>
            {/* Rating */}
            <div className={styles.formGroup}>
              <label className={styles.label}>
                {t('reviews.rating')} <span className={styles.required}>*</span>
              </label>
              <div className={styles.ratingContainer}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => handleRatingChange(star)}
                    className={styles.starButton}
                  >
                    <span
                      className={`${styles.star} ${
                        star <= formData.rating ? styles.starFilled : styles.starEmpty
                      }`}
                    >
                      ★
                    </span>
                  </button>
                ))}
                <span className={styles.ratingText}>
                  {getRatingText(formData.rating)}
                </span>
              </div>
            </div>

            {/* Author Name */}
            <div className={styles.formGroup}>
              <label htmlFor="authorName" className={styles.label}>
                {t('reviews.authorName')} <span className={styles.required}>*</span>
              </label>
              <input
                type="text"
                id="authorName"
                value={formData.authorName}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, authorName: e.target.value }))
                }
                className={styles.input}
                placeholder={t('reviews.namePlaceholder')}
                required
              />
            </div>

            {/* Title (optional) */}
            <div className={styles.formGroup}>
              <label htmlFor="title" className={styles.label}>
                {t('reviews.reviewTitleOptional')}
              </label>
              <input
                type="text"
                id="title"
                value={formData.title}
                onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
                className={styles.input}
                placeholder={t('reviews.titlePlaceholder')}
              />
            </div>

            {/* Comment */}
            <div className={styles.formGroup}>
              <label htmlFor="comment" className={styles.label}>
                {t('reviews.comment')} <span className={styles.required}>*</span>
              </label>
              <textarea
                id="comment"
                value={formData.comment}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, comment: e.target.value }))
                }
                className={styles.textarea}
                placeholder={t('reviews.commentPlaceholder')}
                rows={6}
                required
              />
              <p className={styles.helperText}>
                {t('reviews.helperText')}
              </p>
            </div>

            {error && (
              <div className={styles.errorAlert}>
                <svg className={styles.errorIcon} width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <path d="M10 0C4.48 0 0 4.48 0 10C0 15.52 4.48 20 10 20C15.52 20 20 15.52 20 10C20 4.48 15.52 0 10 0ZM11 15H9V13H11V15ZM11 11H9V5H11V11Z" fill="#ef4444"/>
                </svg>
                {error}
              </div>
            )}

            <div className={styles.formActions}>
              <button
                type="button"
                onClick={() => navigate(-1)}
                className={styles.cancelButton}
                disabled={loading}
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                className={styles.submitButton}
                disabled={loading || !formData.authorName.trim() || !formData.comment.trim()}
              >
                {loading ? t('reviews.submitting') : t('reviews.submit')}
              </button>
            </div>
          </form>

          <div className={styles.info}>
            <h3 className={styles.infoTitle}>{t('reviews.rulesTitle')}</h3>
            <ul className={styles.infoList}>
              <li>{t('reviews.rule1')}</li>
              <li>{t('reviews.rule2')}</li>
              <li>{t('reviews.rule3')}</li>
              <li>{t('reviews.rule4')}</li>
            </ul>
          </div>
        </div>
      </Container>
    </div>
  );
}
