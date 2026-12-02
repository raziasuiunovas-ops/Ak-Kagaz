import { Link } from 'react-router-dom';
import { Package } from 'lucide-react';
import { Container } from '@/components/Container';
import { BackButton } from '@/components/BackButton';
import { EmptyState } from '@/components/EmptyState';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { useLocale } from '@/contexts/LocaleContext';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/services/api';
import styles from './OrderHistoryPage.module.css';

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

interface Order {
  id: string;
  orderNumber: string;
  status: string;
  total: number;
  createdAt: string;
  items: OrderItem[];
  fulfillmentType: 'DELIVERY' | 'PICKUP';
}

interface OrdersResponse {
  orders: Order[];
  total: number;
  page: number;
  limit: number;
}

export function OrderHistoryPage() {
  const { t, locale } = useLocale();
  
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['user-orders'],
    queryFn: () => apiClient.get<OrdersResponse>('/orders'),
  });

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState message={t('orders.loadError')} onRetry={() => void refetch()} />;

  const orders = data?.orders || [];

  if (orders.length === 0) {
    return (
      <div className={styles.orderHistoryPage}>
        <Container>
          <BackButton fallback="/profile" />
          <h1 className={styles.title}>{t('orders.title')}</h1>
          <EmptyState
            icon={<Package className={styles.emptyIcon} />}
            title={t('orders.empty')}
            action={
              <Link to="/catalog" className={styles.continueBtn}>
                {t('cart.continueShopping')}
              </Link>
            }
          />
        </Container>
      </div>
    );
  }

  return (
    <div className={styles.orderHistoryPage}>
      <Container>
        <BackButton fallback="/profile" />
        <h1 className={styles.title}>{t('orders.title')}</h1>

        <div className={styles.ordersList}>
          {orders.map((order) => {
            const statusMap: Record<string, string> = {
              PENDING: locale === 'ru' ? 'Ожидает оплаты' : 'Төлөм күтүлүүдө',
              CONFIRMED: locale === 'ru' ? 'Подтвержден' : 'Ырасталды',
              PROCESSING: locale === 'ru' ? 'В обработке' : 'Иштетилүүдө',
              SHIPPED: locale === 'ru' ? 'Отправлен' : 'Жөнөтүлдү',
              DELIVERED: locale === 'ru' ? 'Доставлен' : 'Жеткирилди',
              CANCELLED: locale === 'ru' ? 'Отменен' : 'Жокко чыгарылды',
            };

            return (
              <div key={order.id} className={styles.orderCard}>
                <div className={styles.orderHeader}>
                  <div className={styles.orderInfo}>
                    <h3 className={styles.orderNumber}>
                      {t('orders.orderNumber')} {order.orderNumber}
                    </h3>
                    <p className={styles.orderDate}>
                      {new Intl.DateTimeFormat(locale === 'ky' ? 'ky-KG' : 'ru-RU', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      }).format(new Date(order.createdAt))}
                    </p>
                  </div>
                  <div className={styles.orderStatus}>
                    <span className={styles.statusBadge}>
                      {statusMap[order.status] || order.status}
                    </span>
                  </div>
                </div>

                <div className={styles.orderItems}>
                  {order.items.slice(0, 3).map((item) => {
                    const productName = item.product.translations.find(
                      (t) => t.locale === locale
                    )?.name || item.product.translations[0]?.name || `${locale === 'ru' ? 'Товар' : 'Товар'} ${item.productId}`;

                    return (
                      <div key={item.id} className={styles.orderItem}>
                        <div className={styles.itemImage} />
                        <div className={styles.itemInfo}>
                          <p className={styles.itemName}>{productName}</p>
                          <p className={styles.itemQuantity}>x {item.quantity}</p>
                        </div>
                      </div>
                    );
                  })}
                  {order.items.length > 3 && (
                    <p className={styles.moreItems}>
                      {locale === 'ru' 
                        ? `+${order.items.length - 3} товаров` 
                        : `+${order.items.length - 3} товар`}
                    </p>
                  )}
                </div>

                <div className={styles.orderFooter}>
                  <div className={styles.orderTotal}>
                    <span>{t('orders.total')}:</span>
                    <span className={styles.totalAmount}>
                      {Number(order.total).toLocaleString(locale)} сом
                    </span>
                  </div>
                  <Link to={`/profile/orders/${order.id}`} className={styles.detailsBtn}>
                    {t('orders.details')}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </Container>
    </div>
  );
}
