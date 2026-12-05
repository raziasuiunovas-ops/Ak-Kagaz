import { useState, useEffect } from 'react';
import { MapPin, Package, TrendingDown, Sparkles, Calculator, ChevronDown } from 'lucide-react';
import { useLocale } from '@/contexts/LocaleContext';
import styles from './DeliveryCalculator.module.css';

interface DeliveryZone {
  id: string;
  name: string;
  city: string;
  baseFee: number;
  freeDeliveryThreshold: number;
  isActive: boolean;
}

export function DeliveryCalculator() {
  const { t } = useLocale();
  const [orderAmount, setOrderAmount] = useState<string>('');
  const [selectedCity, setSelectedCity] = useState<string>('');
  const [deliveryZones, setDeliveryZones] = useState<DeliveryZone[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCalculated, setIsCalculated] = useState(false);

  // Загрузка зон доставки
  useEffect(() => {
    const fetchDeliveryZones = async () => {
      try {
        const response = await fetch(`${import.meta.env.VITE_API_URL}/delivery-zones`);
        if (response.ok) {
          const zones = await response.json();
          // Фильтруем только активные и уникальные города
          const activeZones = zones
            .filter((zone: DeliveryZone) => zone.isActive)
            .filter((zone: DeliveryZone, index: number, self: DeliveryZone[]) => 
              index === self.findIndex((z) => z.city.toLowerCase() === zone.city.toLowerCase())
            );
          setDeliveryZones(activeZones);
        }
      } catch (error) {
        console.error('Error fetching delivery zones:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDeliveryZones();
  }, []);

  const calculateDelivery = () => {
    if (!orderAmount || !selectedCity) return null;

    const amount = parseFloat(orderAmount);
    const zone = deliveryZones.find(z => z.city.toLowerCase() === selectedCity.toLowerCase());
    
    if (!zone) return null;

    const isFree = amount >= zone.freeDeliveryThreshold;
    const deliveryCost = isFree ? 0 : zone.baseFee;
    const totalCost = amount + deliveryCost;
    const savings = isFree ? zone.baseFee : 0;
    const amountNeededForFree = isFree ? 0 : zone.freeDeliveryThreshold - amount;

    return {
      deliveryCost,
      totalCost,
      isFree,
      savings,
      amountNeededForFree,
      baseFee: zone.baseFee,
      threshold: zone.freeDeliveryThreshold
    };
  };

  const result = calculateDelivery();

  const handleCalculate = () => {
    if (orderAmount && selectedCity) {
      setIsCalculated(true);
    }
  };

  const handleInputChange = () => {
    setIsCalculated(false);
  };

  return (
    <div className={styles.calculator}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.iconWrapper}>
          <Calculator className={styles.headerIcon} />
          <Sparkles className={styles.sparkle} />
        </div>
        <div className={styles.headerContent}>
          <h3 className={styles.title}>
            {t('delivery.calculator.title', 'Калькулятор доставки')}
          </h3>
          <p className={styles.subtitle}>
            {t('delivery.calculator.subtitle', 'Узнайте стоимость доставки мгновенно')}
          </p>
        </div>
      </div>

      {/* Form */}
      <div className={styles.form}>
        {/* City Select */}
        <div className={styles.inputGroup}>
          <label className={styles.label}>
            <MapPin className={styles.labelIcon} />
            {t('delivery.calculator.cityLabel', 'Ваш город')}
          </label>
          <div className={styles.selectWrapper}>
            <select
              className={styles.select}
              value={selectedCity}
              onChange={(e) => {
                setSelectedCity(e.target.value);
                handleInputChange();
              }}
              disabled={loading}
            >
              <option value="">
                {loading 
                  ? t('delivery.calculator.loading', 'Загрузка...') 
                  : t('delivery.calculator.selectCity', 'Выберите город')}
              </option>
              {deliveryZones.map((zone) => (
                <option key={zone.id} value={zone.city}>
                  {zone.city}
                </option>
              ))}
            </select>
            <ChevronDown className={styles.selectIcon} />
          </div>
        </div>

        {/* Order Amount Input */}
        <div className={styles.inputGroup}>
          <label className={styles.label}>
            <Package className={styles.labelIcon} />
            {t('delivery.calculator.amountLabel', 'Сумма заказа')}
          </label>
          <div className={styles.inputWrapper}>
            <input
              type="number"
              className={styles.input}
              placeholder={t('delivery.calculator.amountPlaceholder', 'Введите сумму')}
              value={orderAmount}
              onChange={(e) => {
                setOrderAmount(e.target.value);
                handleInputChange();
              }}
              min="0"
              step="100"
            />
            <span className={styles.currency}>
              {t('delivery.calculator.currency', 'сом')}
            </span>
          </div>
        </div>

        {/* Calculate Button */}
        <button
          className={styles.calculateBtn}
          onClick={handleCalculate}
          disabled={!orderAmount || !selectedCity}
        >
          <Calculator className={styles.btnIcon} />
          {t('delivery.calculator.calculate', 'Рассчитать')}
        </button>
      </div>

      {/* Results */}
      {isCalculated && result && (
        <div className={`${styles.results} ${styles.resultsVisible}`}>
          {result.isFree ? (
            // Free Delivery Card
            <div className={styles.freeDeliveryCard}>
              <div className={styles.freeDeliveryIcon}>
                <Sparkles />
              </div>
              <div className={styles.freeDeliveryContent}>
                <div className={styles.freeDeliveryTitle}>
                  {t('delivery.calculator.freeDeliveryTitle', 'Бесплатная доставка!')}
                </div>
                <div className={styles.freeDeliveryText}>
                  {t('delivery.calculator.freeDeliveryText', 'Поздравляем! Вы экономите')} {result.savings} {t('delivery.calculator.currency', 'сом')}
                </div>
              </div>
            </div>
          ) : (
            // Paid Delivery Card
            <div className={styles.paidDeliveryCard}>
              <div className={styles.resultRow}>
                <span className={styles.resultLabel}>
                  {t('delivery.calculator.deliveryCost', 'Стоимость доставки:')}
                </span>
                <span className={styles.resultValue}>
                  {result.deliveryCost} {t('delivery.calculator.currency', 'сом')}
                </span>
              </div>
              
              {result.amountNeededForFree > 0 && (
                <div className={styles.savingsHint}>
                  <TrendingDown className={styles.savingsIcon} />
                  <span>
                    {t('delivery.calculator.addMore', 'Добавьте еще')} <strong>{result.amountNeededForFree}</strong> {t('delivery.calculator.currency', 'сом')} {t('delivery.calculator.forFree', 'для бесплатной доставки')}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Total Cost */}
          <div className={styles.totalCard}>
            <div className={styles.totalRow}>
              <span className={styles.totalLabel}>
                {t('delivery.calculator.orderAmount', 'Сумма заказа:')}
              </span>
              <span className={styles.totalAmount}>
                {parseFloat(orderAmount).toLocaleString()} {t('delivery.calculator.currency', 'сом')}
              </span>
            </div>
            <div className={styles.totalDivider}></div>
            <div className={styles.totalRow}>
              <span className={styles.totalLabel}>
                {t('delivery.calculator.totalCost', 'Итого к оплате:')}
              </span>
              <span className={styles.totalValue}>
                {result.totalCost.toLocaleString()} {t('delivery.calculator.currency', 'сом')}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Info Footer */}
      <div className={styles.infoFooter}>
        <div className={styles.infoItem}>
          <div className={styles.infoDot}></div>
          <span>{t('delivery.calculator.info1', 'Быстрая доставка по всему Кыргызстану')}</span>
        </div>
        <div className={styles.infoItem}>
          <div className={styles.infoDot}></div>
          <span>{t('delivery.calculator.info2', 'Минимальная сумма заказа - 400 сом')}</span>
        </div>
      </div>
    </div>
  );
}
