import { useState } from 'react';
import { Review } from '@/services/reviews.api';
import styles from './ReviewFormModal.module.css';

interface ReviewFormModalProps {
  review?: Review | null; // Если есть - редактирование, нет - создание
  onClose: () => void;
  onSubmit: (data: {
    authorName: string;
    source: string;
    rating: number;
    title?: string;
    comment?: string;
  }) => Promise<void>;
}

const SOURCE_OPTIONS = [
  '2ГИС',
  'Вживую',
  'Google',
  'Яндекс',
  'Instagram',
  'Facebook',
  'WhatsApp',
  'Telegram',
  'Другое',
];

export function ReviewFormModal({ review, onClose, onSubmit }: ReviewFormModalProps) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    authorName: review?.authorName || '',
    source: review?.source || 'Вживую',
    rating: review?.rating || 5,
    title: review?.title || '',
    comment: review?.comment || '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.authorName.trim()) {
      alert('Пожалуйста, укажите имя автора');
      return;
    }

    try {
      setLoading(true);
      await onSubmit(formData);
      onClose();
    } catch (error) {
      console.error('Failed to save review:', error);
      alert('Ошибка при сохранении отзыва');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.modal} onClick={onClose}>
      <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        <h2 className={styles.modalTitle}>
          {review ? 'Редактировать отзыв' : 'Создать отзыв'}
        </h2>

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.formRow}>
            <div className={styles.formGroup}>
              <label htmlFor="authorName">
                Имя автора <span className={styles.required}>*</span>
              </label>
              <input
                type="text"
                id="authorName"
                value={formData.authorName}
                onChange={(e) => setFormData({ ...formData, authorName: e.target.value })}
                className={styles.input}
                placeholder="Например: Ноорузбек Талант"
                required
              />
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="source">
                Источник <span className={styles.required}>*</span>
              </label>
              <select
                id="source"
                value={formData.source}
                onChange={(e) => setFormData({ ...formData, source: e.target.value })}
                className={styles.select}
                required
              >
                {SOURCE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="rating">
              Оценка <span className={styles.required}>*</span>
            </label>
            <div className={styles.ratingSelector}>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setFormData({ ...formData, rating: star })}
                  className={star <= formData.rating ? styles.starActive : styles.starInactive}
                >
                  ★
                </button>
              ))}
              <span className={styles.ratingText}>({formData.rating} из 5)</span>
            </div>
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="title">Заголовок (необязательно)</label>
            <input
              type="text"
              id="title"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className={styles.input}
              placeholder="Например: Эң жакшы магазин"
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="comment">Комментарий (необязательно)</label>
            <textarea
              id="comment"
              value={formData.comment}
              onChange={(e) => setFormData({ ...formData, comment: e.target.value })}
              className={styles.textarea}
              rows={4}
              placeholder="Подробный отзыв о магазине или товаре..."
            />
          </div>

          <div className={styles.formActions}>
            <button type="submit" disabled={loading} className={styles.btnSubmit}>
              {loading ? 'Сохранение...' : review ? 'Сохранить' : 'Создать'}
            </button>
            <button type="button" onClick={onClose} className={styles.btnCancel}>
              Отмена
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
