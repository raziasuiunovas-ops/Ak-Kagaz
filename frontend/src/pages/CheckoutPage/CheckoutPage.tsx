import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Container } from '@/components/Container';
import { BackButton } from '@/components/BackButton';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { apiClient } from '@/services/api';
import { useCart } from '@/hooks/useCart';
import { useCurrentUser } from '@/hooks';
import { useLocale } from '@/contexts/LocaleContext';
import { useQuery } from '@tanstack/react-query';
import styles from './CheckoutPage.module.css';

interface Address {
  id: string;
  label: string | null;
  addressLine1: string;
  city: string;
  region: string | null;
  addressLine2: string | null;
  isDefault: boolean;
}

interface PickupLocation {
  id: string;
  name: string;
  address: string;
  city: string;
}

export function CheckoutPage() {
  const { t, locale } = useLocale();
  const navigate = useNavigate();
  const cart = useCart();
  const currentUser = useCurrentUser();
  const [deliveryType, setDeliveryType] = useState<'delivery' | 'pickup'>('delivery');
  const [createdOrderId, setCreatedOrderId] = useState(() => sessionStorage.getItem('ak-kagaz-pending-checkout-order') ?? '');
  const [pickupLocationId, setPickupLocationId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(false);
  const [phone, setPhone] = useState('+996 ');
  const [addressChoice, setAddressChoice] = useState('');
  const [addressError, setAddressError] = useState('');

  const addresses = useQuery({
    queryKey: ['checkout', 'addresses', currentUser.data?.id],
    queryFn: () => apiClient.get<Address[]>('/users/me/addresses'),
    enabled: Boolean(currentUser.data?.id),
  });
  const locations = useQuery({
    queryKey: ['checkout', 'pickup-locations'],
    queryFn: () => apiClient.get<PickupLocation[]>('/orders/pickup-locations'),
  });
  const savedAddresses = addresses.data ?? [];
  const selectedAddressId = addressChoice === 'new' ? ''
    : savedAddresses.some((address) => address.id === addressChoice) ? addressChoice
    : savedAddresses.find((address) => address.isDefault)?.id ?? (savedAddresses.length === 1 ? savedAddresses[0]?.id ?? '' : '');
  const showNewAddress = addressChoice === 'new' || savedAddresses.length === 0;

  // Функция для создания нового заказа (очистка старого)
  const handleCreateNewOrder = () => {
    sessionStorage.removeItem('ak-kagaz-pending-checkout-order');
    setCreatedOrderId('');
    setSubmitError(false);
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value;
    
    // Если пользователь пытается удалить все, оставляем +996
    if (value.length < 5) {
      setPhone('+996 ');
      return;
    }
    
    // Если пользователь начинает вводить не с +996, добавляем его
    if (!value.startsWith('+996')) {
      value = '+996 ' + value.replace(/^\+?\d{0,3}\s*/, '');
    }
    
    // Убираем все нецифровые символы кроме + и пробелов
    value = value.replace(/[^\d+\s]/g, '');
    
    // Форматируем номер: +996 XXX XXX XXX
    if (value.length > 5) {
      const numbers = value.substring(5).replace(/\s/g, '');
      let formatted = '+996 ';
      
      if (numbers.length > 0) {
        formatted += numbers.substring(0, 3);
      }
      if (numbers.length > 3) {
        formatted += ' ' + numbers.substring(3, 6);
      }
      if (numbers.length > 6) {
        formatted += ' ' + numbers.substring(6, 9);
      }
      
      setPhone(formatted);
    } else {
      setPhone(value);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!createdOrderId && deliveryType === 'delivery' && (addresses.isError || (!showNewAddress && !selectedAddressId))) {
      setAddressError(locale === 'ru' ? 'Выберите адрес доставки или добавьте новый.' : 'Жеткирүү дарегин тандаңыз же жаңысын кошуңуз.');
      return;
    }
    setAddressError('');
    setIsSubmitting(true);
    setSubmitError(false);
    try {
      let currentOrderId = createdOrderId;
      if (!currentOrderId) {
        const form = new FormData(event.currentTarget);
        let deliveryAddressId = selectedAddressId;
        
        console.log('=== CREATING ORDER ===');
        console.log('Delivery type:', deliveryType);
        console.log('Pickup location ID:', pickupLocationId);
        
        if (deliveryType === 'delivery' && showNewAddress) {
          console.log('Creating delivery address...');
          const addressData = {
            label: String(form.get('label') || ''),
            addressLine1: String(form.get('addressLine1') || ''),
            addressLine2: String(form.get('addressLine2') || ''),
            city: String(form.get('city') || ''),
            region: String(form.get('region') || ''),
            country: 'KG',
            isDefault: form.get('makeDefault') === 'on',
          };
          console.log('Address data:', addressData);
          
          const address = await apiClient.post<Address>('/users/me/addresses', addressData);
          deliveryAddressId = address.id;
        }
        
        // Собираем контактные данные и комментарий
        const contactInfo = {
          firstName: String(form.get('firstName') || ''),
          lastName: String(form.get('lastName') || ''),
          phone: String(form.get('phone') || ''),
          comment: String(form.get('comment') || ''),
        };
        console.log('Contact info:', contactInfo);
        
        const orderData = {
          fulfillmentType: deliveryType === 'delivery' ? 'DELIVERY' : 'PICKUP',
          ...(deliveryType === 'delivery' ? { deliveryAddressId } : { pickupLocationId }),
          ...contactInfo,
        };
        console.log('Creating order with data:', orderData);
        
        const order = await apiClient.post<{ id: string }>('/orders', orderData);
        currentOrderId = order.id;
        console.log('Order created:', currentOrderId);
        sessionStorage.setItem('ak-kagaz-pending-checkout-order', currentOrderId);
        setCreatedOrderId(currentOrderId);
      }
      
      console.log('Creating payment for order:', currentOrderId);
      const payment = await apiClient.post<{ paymentUrl: string }>('/payments/finik', { orderId: currentOrderId, locale });
      console.log('Payment URL received:', payment.paymentUrl);
      window.location.assign(payment.paymentUrl);
    } catch (error: any) {
      console.error('=== CHECKOUT ERROR ===');
      console.error('Error object:', error);
      console.error('Error message:', error?.message);
      console.error('Error response:', error?.response);
      console.error('Error data:', error?.response?.data);
      console.error('=====================');
      
      // Показываем более детальную ошибку пользователю
      alert(`Ошибка оформления заказа:\n${error?.message || error?.response?.data?.message || 'Неизвестная ошибка'}\n\nПроверьте консоль браузера (F12) для подробностей.`);
      
      setSubmitError(true);
      setIsSubmitting(false);
    }
  };

  if (cart.isLoading || currentUser.isLoading || addresses.isLoading || locations.isLoading) return <LoadingState />;
  if (cart.error) return <ErrorState message={t('checkout.loadError')} onRetry={() => void cart.refetch()} />;
  if (!cart.data?.items.length && !createdOrderId) {
    return <div className={styles.checkoutPage}><Container size="narrow"><BackButton fallback="/cart" /><ErrorState message={t('checkout.emptyCart')} onRetry={() => navigate('/cart')} /></Container></div>;
  }

  const pickupLocations = locations.data ?? [];

  return (
    <div className={styles.checkoutPage}>
      <Container size="narrow">
        <BackButton fallback="/cart" />
        <h1 className={styles.title}>{t('checkout.title')}</h1>
        {submitError && <p className={styles.submitError} role="alert">{t('checkout.paymentError')}</p>}
        <form onSubmit={(event) => void handleSubmit(event)} className={styles.checkoutForm}>
          {createdOrderId ? (
            <div className={styles.pendingOrderBlock}>
              <p className={styles.pendingNotice}>{t('checkout.pendingOrderNotice')}</p>
              <button 
                type="button" 
                onClick={handleCreateNewOrder}
                className={styles.newOrderButton}
              >
                {locale === 'ru' ? 'Создать новый заказ' : 'Жаңы буюртма түзүү'}
              </button>
            </div>
          ) : <>
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>{t('checkout.deliveryType')}</h2>
            <div className={styles.deliveryTypeGroup}>
              {(['delivery'] as const).map((type) => (
                <label className={styles.radioLabel} key={type}>
                  <input type="radio" name="deliveryType" checked={deliveryType === type} onChange={() => setDeliveryType(type)} className={styles.radio} />
                  <span>{t(`checkout.deliveryType.${type}`)}</span>
                </label>
              ))}
            </div>
          </section>

          {deliveryType === 'delivery' ? (
            <section className={styles.section}>
              <h2 className={styles.sectionTitle}>{t('checkout.address')}</h2>
              {addresses.isError && <p role="alert">{locale === 'ru' ? 'Не удалось загрузить адреса.' : 'Даректер жүктөлгөн жок.'} <button type="button" onClick={() => void addresses.refetch()}>{locale === 'ru' ? 'Повторить' : 'Кайталоо'}</button></p>}
              {!addresses.isError && savedAddresses.length > 0 && <div className={styles.addressChoices}>
                {savedAddresses.map((address) => <label className={styles.radioLabel} key={address.id}>
                  <input type="radio" name="deliveryAddress" checked={selectedAddressId === address.id} onChange={() => { setAddressChoice(address.id); setAddressError(''); }} />
                  <span>{[address.city, address.region, address.addressLine1, address.addressLine2].filter(Boolean).join(', ')}
                    {address.isDefault && <small className={styles.defaultAddress}> · {locale === 'ru' ? 'Основной' : 'Негизги'}</small>}</span>
                </label>)}
                <label className={styles.radioLabel}>
                  <input type="radio" name="deliveryAddress" checked={addressChoice === 'new'} onChange={() => { setAddressChoice('new'); setAddressError(''); }} />
                  <span>{locale === 'ru' ? 'Другой адрес' : 'Башка дарек'}</span>
                </label>
              </div>}
              {!addresses.isError && showNewAddress && <div className={styles.formGrid}>
                <label className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <span className={styles.label}>{t('checkout.streetAddress')}</span>
                  <input 
                    className={styles.input} 
                    name="addressLine1" 
                    required 
                    maxLength={200} 
                    autoComplete="street-address"
                    placeholder={t('checkout.addressPlaceholder')}
                  />
                </label>
                <label className={styles.formGroup}>
                  <span className={styles.label}>{t('checkout.city')}</span>
                  <input className={styles.input} name="city" required maxLength={100} />
                </label>
                <label className={styles.formGroup}>
                  <span className={styles.label}>{t('checkout.region')}</span>
                  <input className={styles.input} name="region" maxLength={100} />
                </label>
                <label className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <span className={styles.label}>{locale === 'ru' ? 'Квартира или офис' : 'Батир же кеңсе'}</span>
                  <input className={styles.input} name="addressLine2" maxLength={200} autoComplete="address-line2" />
                </label>
                <label className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <span><input type="checkbox" name="makeDefault" /> {locale === 'ru' ? 'Сделать основным адресом' : 'Негизги дарек кылуу'}</span>
                </label>
              </div>}
              {addressError && <p role="alert" className={styles.submitError}>{addressError}</p>}
            </section>
          ) : (
            <section className={styles.section}>
              <h2 className={styles.sectionTitle}>{t('checkout.pickupLocation')}</h2>
              {pickupLocations.length ? pickupLocations.map((location) => (
                <label className={styles.radioLabel} key={location.id}>
                  <input type="radio" name="pickupLocation" required checked={pickupLocationId === location.id} onChange={() => setPickupLocationId(location.id)} className={styles.radio} />
                  <span>{location.name} — {location.address}, {location.city}</span>
                </label>
              )) : <p role="status">{t('checkout.noPickupLocations')}</p>}
            </section>
          )}
          </>}

          {!createdOrderId && <section className={styles.section}>
            <h2 className={styles.sectionTitle}>{t('checkout.contactInfo')}</h2>
            <div className={styles.formGrid}>
              <label className={styles.formGroup}>
                <span className={styles.label}>{t('checkout.firstName')}</span>
                <input className={styles.input} name="firstName" required maxLength={50} autoComplete="given-name" />
              </label>
              <label className={styles.formGroup}>
                <span className={styles.label}>{t('checkout.lastName')}</span>
                <input className={styles.input} name="lastName" required maxLength={50} autoComplete="family-name" />
              </label>
              <label className={`${styles.formGroup} ${styles.fullWidth}`}>
                <span className={styles.label}>{t('checkout.phone')}</span>
                <input 
                  className={styles.input} 
                  name="phone" 
                  type="tel" 
                  required 
                  value={phone}
                  onChange={handlePhoneChange}
                  minLength={14}
                  maxLength={16}
                  autoComplete="tel" 
                  placeholder="+996 XXX XXX XXX" 
                />
              </label>
              <label className={`${styles.formGroup} ${styles.fullWidth}`}>
                <span className={styles.label}>{t('checkout.comment')}</span>
                <textarea className={styles.textarea} name="comment" maxLength={500} rows={4} placeholder={t('checkout.commentPlaceholder')} />
              </label>
            </div>
          </section>}

          {!createdOrderId && <section className={styles.section}>
            <h2 className={styles.sectionTitle}>{t('checkout.orderSummary')}</h2>
            <div className={styles.orderSummary}>
              {cart.data?.items.map((item) => <div className={styles.orderItem} key={item.id}><span>{item.product?.translations?.find((translation) => translation.locale === locale)?.name || item.product?.translations?.[0]?.name || item.productId} × {item.quantity}</span><span>{Number(item.subtotal).toLocaleString(locale)} сом</span></div>)}
              <div className={styles.orderDivider} />
              <div className={styles.orderTotal}><span>{t('cart.total')}:</span><span className={styles.totalAmount}>{Number(cart.data?.subtotal ?? 0).toLocaleString(locale)} сом</span></div>
              <p>{t('checkout.serverTotalNotice')}</p>
            </div>
          </section>}

          <button type="submit" className={styles.submitBtn} disabled={isSubmitting || (!createdOrderId && deliveryType === 'delivery' && addresses.isError) || (deliveryType === 'pickup' && pickupLocations.length === 0)}>
            {isSubmitting ? t('checkout.redirecting') : createdOrderId ? t('payment.retry') : t('checkout.placeOrder')}
          </button>
        </form>
      </Container>
    </div>
  );
}
