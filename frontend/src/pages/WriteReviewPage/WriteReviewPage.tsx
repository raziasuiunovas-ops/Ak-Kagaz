import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Container } from '@/components/Container';
import { reviewsApi } from '@/services/reviews.api';
import styles from './WriteReviewPage.module.css';

export function WriteReviewPage() {
  const navigate = useNavigate();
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
      setError('Пожалуйста, введите ваше имя');
      return;
    }

    if (!formData.comment.trim()) {
      setError('Пожалуйста, напишите отзыв');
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
      setError('Не удалось отправить отзыв. Попробуйте позже.');
      console.error('Failed to create review:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRatingChange = (rating: number) => {
    setFormData((prev) => ({ ...prev, rating }));
  };

  if (success) {
    return (
      <div className={styles.page}>
        <Container>
          <div className={styles.successContainer}>
            <div className={styles.successIcon}>✓</div>
            <h1 className={styles.successTitle}>Спасибо за ваш отзыв!</h1>
            <p className={styles.successMessage}>
              Ваш отзыв отправлен на модерацию. После проверки администратором он будет
              опубликован на сайте.
            </p>
            <p className={styles.redirectMessage}>
              Вы будете перенаправлены на главную страницу через несколько секунд...
            </p>
            <button onClick={() => navigate('/')} className={styles.backButton}>
              Вернуться на главную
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
            <h1 className={styles.title}>Оставить отзыв</h1>
            <p className={styles.subtitle}>
              Мы ценим ваше мнение! Поделитесь своим опытом покупок в АК КАГАЗ.
            </p>
          </div>

          <form onSubmit={handleSubmit} className={styles.form}>
            {/* Rating */}
            <div className={styles.formGroup}>
              <label className={styles.label}>
                Оценка <span className={styles.required}>*</span>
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
                  {formData.rating === 5 && 'Отлично!'}
                  {formData.rating === 4 && 'Хорошо'}
                  {formData.rating === 3 && 'Средне'}
                  {formData.rating === 2 && 'Плохо'}
                  {formData.rating === 1 && 'Очень плохо'}
                </span>
              </div>
            </div>

            {/* Author Name */}
            <div className={styles.formGroup}>
              <label htmlFor="authorName" className={styles.label}>
                Ваше имя <span className={styles.required}>*</span>
              </label>
              <input
                type="text"
                id="authorName"
                value={formData.authorName}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, authorName: e.target.value }))
                }
                className={styles.input}
                placeholder="Введите ваше имя"
                required
              />
            </div>

            {/* Title (optional) */}
            <div className={styles.formGroup}>
              <label htmlFor="title" className={styles.label}>
                Заголовок отзыва (необязательно)
              </label>
              <input
                type="text"
                id="title"
                value={formData.title}
                onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
                className={styles.input}
                placeholder="Краткое описание вашего опыта"
              />
            </div>

            {/* Comment */}
            <div className={styles.formGroup}>
              <label htmlFor="comment" className={styles.label}>
                Ваш отзыв <span className={styles.required}>*</span>
              </label>
              <textarea
                id="comment"
                value={formData.comment}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, comment: e.target.value }))
                }
                className={styles.textarea}
                placeholder="Расскажите о вашем опыте покупок..."
                rows={6}
                required
              />
              <p className={styles.helperText}>
                Минимум 10 символов. Пожалуйста, будьте честными и конструктивными.
              </p>
            </div>

            {error && (
              <div className={styles.errorAlert}>
                <span className={styles.errorIcon}>⚠</span>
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
                Отмена
              </button>
              <button
                type="submit"
                className={styles.submitButton}
                disabled={loading || !formData.authorName.trim() || !formData.comment.trim()}
              >
                {loading ? 'Отправка...' : 'Отправить отзыв'}
              </button>
            </div>
          </form>

          <div className={styles.info}>
            <h3 className={styles.infoTitle}>📝 Правила публикации отзывов</h3>
            <ul className={styles.infoList}>
              <li>Отзывы проходят модерацию перед публикацией</li>
              <li>Запрещены нецензурные выражения и оскорбления</li>
              <li>Отзыв должен быть связан с вашим опытом использования наших услуг</li>
              <li>Мы оставляем за собой право не публиковать отзывы, нарушающие правила</li>
            </ul>
          </div>
        </div>
      </Container>
    </div>
  );
}
