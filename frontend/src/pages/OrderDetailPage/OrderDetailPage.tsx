import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Container } from '@/components/Container';
import { BackButton } from '@/components/BackButton';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { useLocale } from '@/contexts/LocaleContext';
import { apiClient } from '@/services/api';
import styles from './OrderDetailPage.module.css';

interface OrderItem {
  id: string;
  productId: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  product: {
    id: string;
    translations: Array<{
      name: string;
      locale: string;
    }>;
  };
}

interface Address {
  addressLine1: string;
  city: string;
  region: string | null;
}

interface PickupLocation {
  name: string;
  address: string;
  city: string;
}

interface Order {
  id: string;
  orderNumber: string;
  status: string;
  total: number;
  subtotal: number;
  deliveryFee: number;
  createdAt: string;
  items: OrderItem[];
  fulfillmentType: 'DELIVERY' | 'PICKUP';
  deliveryAddress: Address | null;
  pickupLocation: PickupLocation | null;
  notes: string | null;
}

export function OrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const { t, locale } = useLocale();

  const { data: order, isLoading, error, refetch } = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => apiClient.get<Order>(`/orders/${orderId}`),
    enabled: !!orderId,
  });

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState message={t('orders.loadError')} onRetry={() => void refetch()} />;
  if (!order) return <ErrorState message={t('orders.notFound')} />;

  const statusMap: Record<string, string> = {
    PENDING: locale === 'ru' ? 'Ожидает оплаты' : 'Төлөм күтүлүүдө',
    CONFIRMED: locale === 'ru' ? 'Подтвержден' : 'Ырасталды',
    PROCESSING: locale === 'ru' ? 'В обработке' : 'Иштетилүүдө',
    SHIPPED: locale === 'ru' ? 'Отправлен' : 'Жөнөтүлдү',
    DELIVERED: locale === 'ru' ? 'Доставлен' : 'Жеткирилди',
    CANCELLED: locale === 'ru' ? 'Отменен' : 'Жокко чыгарылды',
  };

  // Извлечь имя и телефон из notes
  const notesLines = order.notes?.split('\n') || [];
  const customerLine = notesLines.find((line) => line.startsWith('Покупатель:'));
  const commentLine = notesLines.find((line) => line.startsWith('Комментарий:'));
  
  let customerName = '';
  let customerPhone = '';
  
  if (customerLine) {
    const customerData = customerLine.replace('Покупатель:', '').trim();
    const parts = customerData.split('·').map((p) => p.trim());
    customerName = parts[0] || '';
    customerPhone = parts[1] || '';
  }

  const comment = commentLine ? commentLine.replace('Комментарий:', '').trim() : '';

  return (
    <div className={styles.orderDetailPage}>
      <Container>
        <BackButton fallback="/profile/orders" />
        
        <div className={styles.header}>
          <div className={styles.headerTop}>
            <h1 className={styles.title}>
              {t('orders.orderNumber')} {order.orderNumber}
            </h1>
            <span className={`${styles.statusBadge} ${styles[`status${order.status}`]}`}>
              {statusMap[order.status] || order.status}
            </span>
          </div>
          <p className={styles.date}>
            {new Intl.DateTimeFormat(locale === 'ky' ? 'ky-KG' : 'ru-RU', {
              dateStyle: 'long',
              timeStyle: 'short',
            }).format(new Date(order.createdAt))}
          </p>
        </div>

        <div className={styles.content}>
          {/* Информация о заказе */}
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {locale === 'ru' ? 'Информация о заказе' : 'Буюртма жөнүндө маалымат'}
            </h2>
            <div className={styles.infoGrid}>
              <div className={styles.infoItem}>
                <span className={styles.infoLabel}>
                  {locale === 'ru' ? 'Способ получения' : 'Алуу ыкмасы'}
                </span>
                <span className={styles.infoValue}>
                  {order.fulfillmentType === 'DELIVERY' 
                    ? (locale === 'ru' ? 'Доставка' : 'Жеткирүү')
                    : (locale === 'ru' ? 'Самовывоз' : 'Өзү алуу')}
                </span>
              </div>
              
              {order.fulfillmentType === 'DELIVERY' && order.deliveryAddress && (
                <div className={styles.infoItem}>
                  <span className={styles.infoLabel}>
                    {locale === 'ru' ? 'Адрес доставки' : 'Жеткирүү дареги'}
                  </span>
                  <span className={styles.infoValue}>
                    {order.deliveryAddress.addressLine1}, {order.deliveryAddress.city}
                    {order.deliveryAddress.region && `, ${order.deliveryAddress.region}`}
                  </span>
                </div>
              )}

              {order.fulfillmentType === 'PICKUP' && order.pickupLocation && (
                <div className={styles.infoItem}>
                  <span className={styles.infoLabel}>
                    {locale === 'ru' ? 'Пункт выдачи' : 'Алып кетүү жайы'}
                  </span>
                  <span className={styles.infoValue}>
                    {order.pickupLocation.name} ({order.pickupLocation.address}, {order.pickupLocation.city})
                  </span>
                </div>
              )}

              {customerName && (
                <div className={styles.infoItem}>
                  <span className={styles.infoLabel}>
                    {locale === 'ru' ? 'Получатель' : 'Алуучу'}
                  </span>
                  <span className={styles.infoValue}>{customerName}</span>
                </div>
              )}

              {customerPhone && (
                <div className={styles.infoItem}>
                  <span className={styles.infoLabel}>
                    {locale === 'ru' ? 'Телефон' : 'Телефон'}
                  </span>
                  <span className={styles.infoValue}>{customerPhone}</span>
                </div>
              )}

              {comment && (
                <div className={styles.infoItem}>
                  <span className={styles.infoLabel}>
                    {locale === 'ru' ? 'Комментарий' : 'Комментарий'}
                  </span>
                  <span className={styles.infoValue}>{comment}</span>
                </div>
              )}
            </div>
          </section>

          {/* Товары */}
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {locale === 'ru' ? 'Товары' : 'Товарлар'}
            </h2>
            <div className={styles.items}>
              {order.items.map((item) => {
                const productName = item.product.translations.find(
                  (t) => t.locale === locale
                )?.name || item.product.translations[0]?.name || `Товар ${item.productId}`;

                return (
                  <div key={item.id} className={styles.item}>
                    <div className={styles.itemImage} />
                    <div className={styles.itemInfo}>
                      <Link to={`/product/${item.productId}`} className={styles.itemName}>
                        {productName}
                      </Link>
                      <p className={styles.itemQuantity}>
                        {item.quantity} × {Number(item.unitPrice).toLocaleString(locale)} {locale === 'ru' ? 'сом' : 'сом'}
                      </p>
                    </div>
                    <div className={styles.itemTotal}>
                      {Number(item.subtotal).toLocaleString(locale)} {locale === 'ru' ? 'сом' : 'сом'}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Итого */}
          <section className={styles.section}>
            <div className={styles.summary}>
              <div className={styles.summaryRow}>
                <span>{locale === 'ru' ? 'Сумма товаров' : 'Товарлардын суммасы'}</span>
                <span>{Number(order.subtotal).toLocaleString(locale)} {locale === 'ru' ? 'сом' : 'сом'}</span>
              </div>
              <div className={styles.summaryRow}>
                <span>{locale === 'ru' ? 'Доставка' : 'Жеткирүү'}</span>
                <span>
                  {order.deliveryFee > 0 
                    ? `${Number(order.deliveryFee).toLocaleString(locale)} ${locale === 'ru' ? 'сом' : 'сом'}` 
                    : (locale === 'ru' ? 'Бесплатно' : 'Акысыз')}
                </span>
              </div>
              <div className={`${styles.summaryRow} ${styles.summaryTotal}`}>
                <span>{locale === 'ru' ? 'Итого' : 'Жалпы'}</span>
                <span>{Number(order.total).toLocaleString(locale)} {locale === 'ru' ? 'сом' : 'сом'}</span>
              </div>
            </div>
          </section>
        </div>
      </Container>
    </div>
  );
}
