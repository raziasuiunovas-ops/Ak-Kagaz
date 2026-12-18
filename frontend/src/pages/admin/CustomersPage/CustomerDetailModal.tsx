import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { apiClient } from '@/services/api';
import { CustomerTierBadge, CustomerTier } from './CustomerTierBadge';
import styles from './CustomerDetailModal.module.css';

interface Translation {
  locale: string;
  name: string;
}

interface CustomerOrder {
  id: string;
  orderNumber: string;
  status: string;
  total: number | string;
  currency: string;
  createdAt: string;
  fulfillmentType: 'DELIVERY' | 'PICKUP';
  deliveryAddress: { addressLine1: string; city: string; region: string | null } | null;
  pickupLocation: { name: string; address: string; city: string } | null;
  delivery: { status: string; deliveredAt: string | null } | null;
  statusHistory: Array<{ createdAt: string }>;
  payments: Array<{ method: string; status: string; completedAt: string | null }>;
  items: Array<{
    id: string;
    quantity: number;
    subtotal: number | string;
    product: { translations: Translation[] };
  }>;
}

interface CustomerReview {
  id: string;
  rating: number;
  title: string | null;
  comment: string | null;
  status: string;
  createdAt: string;
  product: { translations: Translation[] } | null;
}

interface CustomerDetails {
  customer: {
    id: string;
    customerNumber: number;
    email: string;
    phone: string | null;
    status: string;
    createdAt: string;
    profile: { firstName: string | null; lastName: string | null; middleName: string | null } | null;
  };
  crmStatus: CustomerTier;
  totalSpent: number;
  purchasedOrderCount: number;
  orders: CustomerOrder[];
  reviews: CustomerReview[];
}

const dateFormat = new Intl.DateTimeFormat('ru-KG', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bishkek',
});
const moneyFormat = new Intl.NumberFormat('ru-KG', { maximumFractionDigits: 2 });
const orderStatusLabels: Record<string, string> = {
  PENDING: 'Ожидает подтверждения', CONFIRMED: 'Подтверждён', PROCESSING: 'В обработке',
  READY: 'Готов к выдаче', SHIPPED: 'Отправлен', DELIVERED: 'Доставлен',
  CANCELLED: 'Отменён', REFUNDED: 'Возврат',
};
const accountStatusLabels: Record<string, string> = {
  ACTIVE: 'Активен', INACTIVE: 'Неактивен', BLOCKED: 'Заблокирован',
  PENDING_VERIFICATION: 'Не подтверждён',
};

function formatMoney(value: number | string, currency = 'KGS') {
  return moneyFormat.format(Number(value)) + ' ' + (currency === 'KGS' ? 'сом' : currency);
}

function customerName(customer: CustomerDetails['customer']) {
  return [customer.profile?.firstName, customer.profile?.middleName, customer.profile?.lastName]
    .filter(Boolean).join(' ') || customer.email;
}

function translationName(translations: Translation[] | undefined) {
  return translations?.find((entry) => entry.locale === 'ru')?.name
    ?? translations?.find((entry) => entry.locale === 'ky')?.name
    ?? translations?.[0]?.name ?? 'Товар';
}

function orderDestination(order: CustomerOrder) {
  if (order.fulfillmentType === 'PICKUP') {
    return order.pickupLocation
      ? 'Самовывоз: ' + [order.pickupLocation.name, order.pickupLocation.city, order.pickupLocation.address].join(', ')
      : 'Самовывоз';
  }
  if (!order.deliveryAddress) return 'Адрес доставки не указан';
  return 'Доставка: ' + [order.deliveryAddress.city, order.deliveryAddress.region, order.deliveryAddress.addressLine1]
    .filter(Boolean).join(', ');
}

export function CustomerDetailModal({ customerId, onClose }: { customerId: string | null; onClose: () => void }) {
  const detail = useQuery({
    queryKey: ['admin', 'customer-detail', customerId],
    queryFn: () => apiClient.get<CustomerDetails>('/users/admin/customers/' + customerId),
    enabled: Boolean(customerId),
  });

  useEffect(() => {
    if (!customerId) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [customerId, onClose]);

  if (!customerId) return null;

  return (
    <div className={styles.backdrop} onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="customer-detail-title">
        <header className={styles.header}>
          <div>
            <p className={styles.eyebrow}>Карточка покупателя</p>
            <h2 className={styles.title} id="customer-detail-title">История и покупки</h2>
          </div>
          <button className={styles.closeButton} type="button" onClick={onClose} aria-label="Закрыть"><X size={20} /></button>
        </header>
        {detail.isLoading ? (
          <div className={styles.state}>Загружаю карточку покупателя…</div>
        ) : detail.error || !detail.data ? (
          <div className={styles.state} role="alert">
            Не удалось загрузить данные покупателя.
            <button type="button" onClick={() => void detail.refetch()}>Повторить</button>
          </div>
        ) : (
          <div className={styles.body}>
            <section className={styles.customerCard}>
              <div className={styles.customerIdentity}>
                <div>
                  <h3>{customerName(detail.data.customer)}</h3>
                  <p>{detail.data.customer.email}</p>
                  <p>{detail.data.customer.phone || 'Телефон не указан'}</p>
                  <p>ID: AK-{String(detail.data.customer.customerNumber).padStart(6, '0')}</p>
                </div>
                <CustomerTierBadge tier={detail.data.crmStatus} />
              </div>
              <div className={styles.metrics}>
                <div><span>Сумма покупок</span><strong>{formatMoney(detail.data.totalSpent)}</strong></div>
                <div><span>Подтверждённых заказов</span><strong>{detail.data.purchasedOrderCount}</strong></div>
                <div><span>Статус аккаунта</span><strong>{accountStatusLabels[detail.data.customer.status] ?? detail.data.customer.status}</strong></div>
                <div><span>Регистрация</span><strong>{dateFormat.format(new Date(detail.data.customer.createdAt))}</strong></div>
              </div>
            </section>
            <section className={styles.section}>
              <div className={styles.sectionHeading}><h3>Заказы и получение</h3><span>{detail.data.orders.length}</span></div>
              {detail.data.orders.length ? (
                <div className={styles.orderList}>
                  {detail.data.orders.map((order) => (
                    <article className={styles.orderCard} key={order.id}>
                      <div className={styles.orderHeader}>
                        <div><strong>№ {order.orderNumber}</strong><time>Оформлен: {dateFormat.format(new Date(order.createdAt))}</time></div>
                        <div className={styles.orderTotal}>
                          <strong>{formatMoney(order.total, order.currency)}</strong>
                          <span>{orderStatusLabels[order.status] ?? order.status}</span>
                        </div>
                      </div>
                      <p className={styles.destination}>{orderDestination(order)}</p>
                      {(order.delivery?.deliveredAt || order.statusHistory[0]?.createdAt) && (
                        <p className={styles.destination}>
                          Получен: {dateFormat.format(new Date(order.delivery?.deliveredAt || order.statusHistory[0]!.createdAt))}
                        </p>
                      )}
                      <ul className={styles.items}>
                        {order.items.map((item) => (
                          <li key={item.id}>
                            <span>{translationName(item.product.translations)} × {item.quantity}</span>
                            <strong>{formatMoney(item.subtotal, order.currency)}</strong>
                          </li>
                        ))}
                      </ul>
                      {order.payments.length > 0 && (
                        <p className={styles.paymentLine}>
                          Оплата: {order.payments.map((payment) => payment.method + ' · ' + payment.status).join(', ')}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              ) : <p className={styles.empty}>Покупатель пока не оформлял заказы.</p>}
            </section>
            <section className={styles.section}>
              <div className={styles.sectionHeading}><h3>Отзывы</h3><span>{detail.data.reviews.length}</span></div>
              {detail.data.reviews.length ? (
                <div className={styles.reviewList}>
                  {detail.data.reviews.map((review) => (
                    <article className={styles.reviewCard} key={review.id}>
                      <div className={styles.reviewHeader}>
                        <div><strong>{review.product ? translationName(review.product.translations) : 'Общий отзыв'}</strong><time>{dateFormat.format(new Date(review.createdAt))}</time></div>
                        <span className={styles.reviewStatus}>
                          {review.status === 'APPROVED' ? 'Опубликован' : review.status === 'REJECTED' ? 'Отклонён' : 'На модерации'}
                        </span>
                      </div>
                      <div className={styles.rating} aria-label={'Оценка ' + review.rating + ' из 5'}>
                        {'★'.repeat(Math.max(0, Math.min(5, review.rating)))}{'☆'.repeat(Math.max(0, 5 - review.rating))}
                      </div>
                      {review.title && <strong>{review.title}</strong>}
                      {review.comment && <p>{review.comment}</p>}
                    </article>
                  ))}
                </div>
              ) : <p className={styles.empty}>Отзывов пока нет.</p>}
            </section>
          </div>
        )}
      </section>
    </div>
  );
}
