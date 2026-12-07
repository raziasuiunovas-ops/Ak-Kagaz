import { useQuery } from '@tanstack/react-query';
import { Eye, Lightbulb, RefreshCw, ShoppingBag, Sparkles } from 'lucide-react';
import { StatCard } from '@/components/StatCard';
import { apiClient } from '@/services/api';
import styles from './RecommendationsAdminPage.module.css';

interface RecommendationPair {
  id: string;
  frequency: number;
  source: 'MANUAL' | 'AUTOMATIC';
  product: { sku: string; name: string };
  relatedProduct: { sku: string; name: string };
}

interface ViewedProduct {
  id: string;
  sku: string;
  name: string;
  thumbnailUrl: string | null;
  viewCount: number;
  lastViewedAt: string | null;
}

interface RecommendationsOverview {
  stats: {
    pairCount: number;
    manualPairCount: number;
    automaticPairCount: number;
    trackedProductCount: number;
    totalViewEvents: number;
    deliveredOrderCount: number;
  };
  pairs: RecommendationPair[];
  viewedProducts: ViewedProduct[];
}

const numberFormat = new Intl.NumberFormat('ru-KG');
const dateFormat = new Intl.DateTimeFormat('ru-KG', {
  day: 'numeric', month: 'short', year: 'numeric',
  timeZone: 'Asia/Bishkek',
});

function formatDate(value: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : dateFormat.format(date);
}

export function RecommendationsAdminPage() {
  const overview = useQuery({
    queryKey: ['admin', 'recommendations-overview'],
    queryFn: () => apiClient.get<RecommendationsOverview>('/recommendations/admin/overview'),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
  const stats = overview.data?.stats;

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Рекомендации</h1>
          <p className={styles.subtitle}>
            Здесь видно, как сайт подбирает товары покупателям, какие связи уже сохранены и какие товары просматривают.
          </p>
        </div>
        <button
          className={styles.refreshButton}
          type="button"
          onClick={() => void overview.refetch()}
          disabled={overview.isFetching}
        >
          <RefreshCw size={17} className={overview.isFetching ? styles.spinning : undefined} />
          Обновить
        </button>
      </div>

      <div className={styles.statsGrid}>
        <StatCard title="Связи «Покупают вместе»" value={stats?.pairCount ?? (overview.isError ? '—' : '…')} icon="recommend" color="blue" />
        <StatCard title="Связей отмечено вручную" value={stats?.manualPairCount ?? (overview.isError ? '—' : '…')} icon="tune" color="green" />
        <StatCard title="Автоматических связей" value={stats?.automaticPairCount ?? (overview.isError ? '—' : '…')} icon="auto_awesome" color="orange" />
        <StatCard title="Всего просмотров" value={stats ? numberFormat.format(stats.totalViewEvents) : (overview.isError ? '—' : '…')} icon="visibility" color="blue" subtitle={stats ? `${numberFormat.format(stats.trackedProductCount)} товаров в истории` : undefined} />
      </div>

      {overview.error && (
        <div className={styles.error} role="alert">
          Не удалось загрузить рекомендации. <button type="button" onClick={() => void overview.refetch()}>Повторить</button>
        </div>
      )}

      <section className={styles.content} aria-labelledby="recommendation-purpose-title">
        <div className={styles.sectionHeading}>
          <div className={styles.sectionIcon}><Lightbulb size={20} aria-hidden="true" /></div>
          <div>
            <h2 className={styles.sectionTitle} id="recommendation-purpose-title">Для чего нужен раздел</h2>
            <p className={styles.sectionDescription}>Сайт подбирает товары автоматически по поведению покупателей. Этот раздел показывает уже сохранённые связи «Покупают вместе» и сигналы, которые помогают рекомендациям.</p>
          </div>
        </div>
        <div className={styles.rulesGrid}>
          <article className={styles.rule}>
            <Sparkles size={18} aria-hidden="true" />
            <div><h3>Персональные</h3><p>Учитывают просмотренные товары и историю доставленных заказов покупателя.</p></div>
          </article>
          <article className={styles.rule}>
            <ShoppingBag size={18} aria-hidden="true" />
            <div><h3>Похожие и вместе</h3><p>Похожие товары берутся из той же категории. Для «Покупают вместе» используются сохранённые связи.</p></div>
          </article>
          <article className={styles.rule}>
            <Eye size={18} aria-hidden="true" />
            <div><h3>Популярные и в тренде</h3><p>Популярность связана с заказами, а тренды — с недавними просмотрами.</p></div>
          </article>
        </div>
      </section>

      <section className={styles.content} aria-labelledby="recommendation-pairs-title">
        <div className={styles.sectionHeader}>
          <div>
            <h2 className={styles.sectionTitle} id="recommendation-pairs-title">Подборки «Покупают вместе»</h2>
            <p className={styles.sectionDescription}>Автоматический анализ сохраняет пары товаров, которые встречались вместе минимум в двух доставленных заказах.</p>
          </div>
          {stats && <span className={styles.count}>{numberFormat.format(stats.automaticPairCount)} автоматически · {numberFormat.format(stats.manualPairCount)} вручную</span>}
        </div>
        {overview.isLoading ? (
          <div className={styles.state}>Загружаю связи товаров…</div>
        ) : overview.error ? (
          <div className={styles.state} role="alert">Не удалось получить сохранённые подборки.</div>
        ) : !overview.data?.pairs.length ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}><ShoppingBag size={22} aria-hidden="true" /></div>
            <h3>Сохранённых связей пока нет</h3>
            <p>Здесь пока пусто. Автоматические связи можно сформировать после появления повторяющихся доставленных заказов; сейчас таких заказов: {numberFormat.format(stats?.deliveredOrderCount ?? 0)}.</p>
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead><tr><th>Товар</th><th>Рекомендуемый товар</th><th>Источник</th><th>Частота</th></tr></thead>
              <tbody>{overview.data.pairs.map((pair) => (
                <tr key={pair.id}>
                  <td><strong>{pair.product.name}</strong><span>{pair.product.sku}</span></td>
                  <td><strong>{pair.relatedProduct.name}</strong><span>{pair.relatedProduct.sku}</span></td>
                  <td><span className={`${styles.badge} ${pair.source === 'MANUAL' ? styles.manual : styles.automatic}`}>{pair.source === 'MANUAL' ? 'Вручную' : 'Автоматически'}</span></td>
                  <td>{numberFormat.format(pair.frequency)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>

      <section className={styles.content} aria-labelledby="recommendation-views-title">
        <div className={styles.sectionHeader}>
          <div>
            <h2 className={styles.sectionTitle} id="recommendation-views-title">Недавно просматривали</h2>
            <p className={styles.sectionDescription}>Товары с недавней активностью. В таблице показано накопленное число просмотров за всё время учёта.</p>
          </div>
          {stats && <span className={styles.count}>Активность за последние 30 дней · {numberFormat.format(stats.trackedProductCount)} товаров имеют историю просмотров</span>}
        </div>
        {overview.isLoading ? (
          <div className={styles.state}>Загружаю статистику просмотров…</div>
        ) : overview.error ? (
          <div className={styles.state} role="alert">Не удалось получить статистику просмотров.</div>
        ) : !overview.data?.viewedProducts.length ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}><Eye size={22} aria-hidden="true" /></div>
            <h3>Просмотров за последние 30 дней пока нет</h3>
            <p>Когда покупатели будут открывать товары, реальные данные появятся здесь автоматически.</p>
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead><tr><th>Товар</th><th>Просмотры</th><th>Последний просмотр</th></tr></thead>
              <tbody>{overview.data.viewedProducts.map((product) => (
                <tr key={product.id}>
                  <td>
                    <div className={styles.productCell}>
                      <div className={styles.thumbnail}>{product.thumbnailUrl && <img src={product.thumbnailUrl} alt="" loading="lazy" />}</div>
                      <div className={styles.productInfo}><strong>{product.name}</strong><span>{product.sku}</span></div>
                    </div>
                  </td>
                  <td><strong>{numberFormat.format(product.viewCount)}</strong></td>
                  <td>{formatDate(product.lastViewedAt)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
