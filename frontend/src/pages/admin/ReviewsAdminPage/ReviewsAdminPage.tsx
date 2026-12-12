import { useState, useEffect } from 'react';
import { StatCard } from '@/components/StatCard';
import { Select } from '@/components/Select';
import { reviewsApi, Review, ReviewStats } from '@/services/reviews.api';
import { ReviewFormModal } from './ReviewFormModal';
import styles from './ReviewsAdminPage.module.css';

export function ReviewsAdminPage() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [stats, setStats] = useState<ReviewStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [selectedReview, setSelectedReview] = useState<Review | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingReview, setEditingReview] = useState<Review | null>(null);
  const [moderationNotes, setModerationNotes] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    loadReviews();
    loadStats();
  }, [page, filterStatus]);

  const loadReviews = async () => {
    try {
      setLoading(true);
      console.log('[ReviewsAdmin] Loading reviews with params:', {
        page,
        limit: 20,
        status: filterStatus || undefined
      });
      
      const response = await reviewsApi.getAllReviews({
        page,
        limit: 20,
        status: filterStatus || undefined,
      });
      
      console.log('[ReviewsAdmin] API Response:', {
        dataLength: response.data?.length || 0,
        total: response.meta?.total || 0,
        page: response.meta?.page || 0,
        totalPages: response.meta?.totalPages || 0
      });
      
      setReviews(response.data || []);
      setTotalPages(response.meta?.totalPages || 1);
    } catch (error) {
      console.error('[ReviewsAdmin] Failed to load reviews:', error);
      // Показываем ошибку пользователю
      alert('Ошибка при загрузке отзывов. Проверьте консоль браузера.');
      setReviews([]); // Очищаем список при ошибке
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const statsData = await reviewsApi.getReviewStats();
      setStats(statsData);
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  };

  const handleApprove = async (reviewId: string) => {
    try {
      setActionLoading(true);
      await reviewsApi.approveReview(reviewId, {
        moderationNotes: moderationNotes || undefined,
      });
      await loadReviews();
      await loadStats();
      setShowModal(false);
      setSelectedReview(null);
      setModerationNotes('');
    } catch (error) {
      console.error('Failed to approve review:', error);
      alert('Ошибка при одобрении отзыва');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (reviewId: string) => {
    if (!moderationNotes.trim()) {
      alert('Пожалуйста, укажите причину отклонения');
      return;
    }
    try {
      setActionLoading(true);
      await reviewsApi.rejectReview(reviewId, {
        moderationNotes,
      });
      await loadReviews();
      await loadStats();
      setShowModal(false);
      setSelectedReview(null);
      setModerationNotes('');
    } catch (error) {
      console.error('Failed to reject review:', error);
      alert('Ошибка при отклонении отзыва');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async (reviewId: string) => {
    if (!confirm('Вы уверены, что хотите удалить этот отзыв?')) {
      return;
    }
    try {
      await reviewsApi.deleteReview(reviewId);
      await loadReviews();
      await loadStats();
    } catch (error) {
      console.error('Failed to delete review:', error);
      alert('Ошибка при удалении отзыва');
    }
  };

  const openModal = (review: Review) => {
    setSelectedReview(review);
    setModerationNotes(review.moderationNotes || '');
    setShowModal(true);
  };

  const handleCreateReview = () => {
    setEditingReview(null);
    setShowFormModal(true);
  };

  const handleEditReview = (review: Review) => {
    setEditingReview(review);
    setShowFormModal(true);
  };

  const handleFormSubmit = async (data: {
    authorName: string;
    source: string;
    rating: number;
    title?: string;
    comment?: string;
  }) => {
    if (editingReview) {
      // Редактирование существующего отзыва
      await reviewsApi.updateReview(editingReview.id, data);
    } else {
      // Создание нового отзыва
      await reviewsApi.createReview(data);
    }
    await loadReviews();
    await loadStats();
    setShowFormModal(false);
    setEditingReview(null);
  };

  const getStatusBadge = (status: string) => {
    const badges = {
      PENDING: { text: 'На модерации', className: styles.badgePending },
      APPROVED: { text: 'Опубликован', className: styles.badgeApproved },
      REJECTED: { text: 'Отклонен', className: styles.badgeRejected },
    };
    const badge = badges[status as keyof typeof badges] || badges.PENDING;
    return <span className={badge.className}>{badge.text}</span>;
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

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.title}>Управление отзывами</h1>
        <button onClick={handleCreateReview} className={styles.btnCreate}>
          + Создать отзыв
        </button>
      </div>

      {/* Statistics Cards */}
      <div className={styles.statsGrid}>
        <StatCard
          title="Всего отзывов"
          value={stats?.total.toString() || '0'}
          icon="star"
          color="blue"
        />
        <StatCard
          title="Опубликовано"
          value={stats?.approved.toString() || '0'}
          icon="check_circle"
          color="green"
        />
        <StatCard
          title="На модерации"
          value={stats?.pending.toString() || '0'}
          icon="pending"
          color="orange"
        />
        <StatCard
          title="Отклонено"
          value={stats?.rejected.toString() || '0'}
          icon="cancel"
          color="red"
        />
      </div>

      {/* Filters */}
      <div className={styles.filters}>
        <Select
          ariaLabel="Статус отзывов"
          value={filterStatus}
          onChange={(value) => {
            setFilterStatus(value);
            setPage(1);
          }}
          className={styles.filterSelect}
          options={[
            { value: '', label: 'Все статусы' },
            { value: 'PENDING', label: 'На модерации' },
            { value: 'APPROVED', label: 'Опубликованные' },
            { value: 'REJECTED', label: 'Отклоненные' },
          ]}
        />
      </div>

      {/* Reviews Table */}
      <div className={styles.tableContainer}>
        {loading ? (
          <div className={styles.loading}>Загрузка...</div>
        ) : reviews.length === 0 ? (
          <div className={styles.empty}>Отзывов не найдено</div>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Автор</th>
                <th>Источник</th>
                <th>Оценка</th>
                <th>Отзыв</th>
                <th>Товар</th>
                <th>Статус</th>
                <th>Дата</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              {reviews.map((review) => (
                <tr key={review.id}>
                  <td>{review.authorName}</td>
                  <td>
                    <span className={styles.sourceBadge}>{review.source}</span>
                  </td>
                  <td>{renderStars(review.rating)}</td>
                  <td className={styles.commentCell}>
                    {review.title && <strong>{review.title}</strong>}
                    {review.comment && (
                      <p className={styles.comment}>{review.comment}</p>
                    )}
                  </td>
                  <td>
                    {review.product?.translations?.[0]?.name || 'Общий отзыв'}
                  </td>
                  <td>{getStatusBadge(review.status)}</td>
                  <td>{new Date(review.createdAt).toLocaleDateString('ru-RU')}</td>
                  <td className={styles.actions}>
                    <button
                      onClick={() => handleEditReview(review)}
                      className={styles.btnEdit}
                      title="Редактировать"
                    >
                      ✎
                    </button>
                    {review.status === 'PENDING' && (
                      <>
                        <button
                          onClick={() => openModal(review)}
                          className={styles.btnApprove}
                          title="Одобрить"
                        >
                          ✓
                        </button>
                        <button
                          onClick={() => openModal(review)}
                          className={styles.btnReject}
                          title="Отклонить"
                        >
                          ✗
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => handleDelete(review.id)}
                      className={styles.btnDelete}
                      title="Удалить"
                    >
                      🗑
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className={styles.pagination}>
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className={styles.paginationBtn}
          >
            ← Назад
          </button>
          <span className={styles.paginationInfo}>
            Страница {page} из {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className={styles.paginationBtn}
          >
            Вперед →
          </button>
        </div>
      )}

      {/* Moderation Modal */}
      {showModal && selectedReview && (
        <div className={styles.modal} onClick={() => setShowModal(false)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <h2 className={styles.modalTitle}>Модерация отзыва</h2>
            <div className={styles.modalBody}>
              <div className={styles.reviewDetails}>
                <p>
                  <strong>Автор:</strong>{' '}
                  {selectedReview.user?.profile?.firstName || 'Аноним'}
                </p>
                <p>
                  <strong>Оценка:</strong> {renderStars(selectedReview.rating)}
                </p>
                {selectedReview.title && (
                  <p>
                    <strong>Заголовок:</strong> {selectedReview.title}
                  </p>
                )}
                {selectedReview.comment && (
                  <p>
                    <strong>Комментарий:</strong> {selectedReview.comment}
                  </p>
                )}
              </div>
              <div className={styles.formGroup}>
                <label htmlFor="moderationNotes">Примечания модератора:</label>
                <textarea
                  id="moderationNotes"
                  value={moderationNotes}
                  onChange={(e) => setModerationNotes(e.target.value)}
                  className={styles.textarea}
                  rows={4}
                  placeholder="Добавьте примечания (необязательно для одобрения, обязательно для отклонения)"
                />
              </div>
              <div className={styles.modalActions}>
                <button
                  onClick={() => handleApprove(selectedReview.id)}
                  disabled={actionLoading}
                  className={styles.btnApproveModal}
                >
                  {actionLoading ? 'Загрузка...' : 'Одобрить'}
                </button>
                <button
                  onClick={() => handleReject(selectedReview.id)}
                  disabled={actionLoading}
                  className={styles.btnRejectModal}
                >
                  {actionLoading ? 'Загрузка...' : 'Отклонить'}
                </button>
                <button
                  onClick={() => {
                    setShowModal(false);
                    setSelectedReview(null);
                    setModerationNotes('');
                  }}
                  className={styles.btnCancel}
                >
                  Отмена
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Review Form Modal (Create/Edit) */}
      {showFormModal && (
        <ReviewFormModal
          review={editingReview}
          onClose={() => {
            setShowFormModal(false);
            setEditingReview(null);
          }}
          onSubmit={handleFormSubmit}
        />
      )}
    </div>
  );
}
