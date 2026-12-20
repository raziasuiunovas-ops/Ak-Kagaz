import { useSearchParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { Container } from '@/components/Container';
import { CategoryCard } from '@/components/CategoryCard/CategoryCard';
import { ProductCard } from '@/components/ProductCard';
import { Breadcrumbs, type BreadcrumbItem } from '@/components/Breadcrumbs';
import { BackButton } from '@/components/BackButton';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { Icon } from '@/components/Icon';
import { useCategories, useProducts } from '@/hooks';
import { useLocale } from '@/contexts/LocaleContext';
import { usePageMetadata } from '@/hooks/usePageMetadata';
import { usePointerTilt } from '@/hooks/usePointerTilt';
import styles from './CatalogPage.module.css';

export function CatalogPage() {
  const { t, locale } = useLocale();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const searchQuery = searchParams.get('search') || '';
  const catalogIntroRef = usePointerTilt<HTMLElement>(3.2);
  
  // Local state for search input
  const [inputValue, setInputValue] = useState(searchQuery);
  
  // Sync input value with URL search param
  useEffect(() => {
    setInputValue(searchQuery);
  }, [searchQuery]);
  
  // Set page metadata
  usePageMetadata({
    title: searchQuery ? `${searchQuery} - Поиск` : 'meta.catalog.title',
    description: 'meta.catalog.description',
    path: '/catalog',
  });
  
  const categories = useCategories({ locale, isActive: true, limit: 100 });
  
  // Если есть поисковый запрос, ищем товары
  const searchResults = useProducts({
    locale,
    status: 'ACTIVE',
    search: searchQuery,
    limit: 100,
  });
  
  const breadcrumbs: BreadcrumbItem[] = [
    { label: t('nav.home'), path: '/' },
    { label: t('nav.catalog') },
    ...(searchQuery ? [{ label: `${locale === 'ru' ? 'Поиск' : 'Издөө'}: ${searchQuery}` }] : []),
  ];

  // Если есть поисковый запрос, показываем результаты поиска
  if (searchQuery) {
    return (
      <div className={styles.catalogPage}>
        <Container>
          <BackButton fallback="/catalog" />
          <Breadcrumbs items={breadcrumbs} />
          
          {/* Inline Search Bar */}
          <div className={styles.searchHeader}>
            <form className={styles.searchForm} onSubmit={(e) => { e.preventDefault(); }}>
              <div className={styles.searchInputWrapper}>
                <Icon name="search" className={styles.searchIcon} />
                <input
                  type="text"
                  className={styles.searchInput}
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder={locale === 'ru' ? 'Поиск товаров...' : 'Товарларды издөө...'}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const newQuery = inputValue.trim();
                      if (newQuery) {
                        navigate(`/catalog?search=${encodeURIComponent(newQuery)}`);
                      }
                    }
                  }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className={styles.clearButton}
                    onClick={() => navigate('/catalog')}
                    aria-label={locale === 'ru' ? 'Очистить' : 'Тазалоо'}
                  >
                    <Icon name="x" />
                  </button>
                )}
              </div>
            </form>
          </div>
          
          {searchResults.isLoading ? (
            <LoadingState message={t('common.loading')} />
          ) : searchResults.error ? (
            <ErrorState message={searchResults.error.message} onRetry={() => void searchResults.refetch()} />
          ) : searchResults.data?.data.length ? (
            <>
              <p className={styles.searchResultsCount}>
                {locale === 'ru' 
                  ? `Найдено: ${searchResults.data.meta.total} ${searchResults.data.meta.total === 1 ? 'товар' : searchResults.data.meta.total < 5 ? 'товара' : 'товаров'}`
                  : `Табылды: ${searchResults.data.meta.total} товар`
                }
              </p>
              <div className={styles.productsGrid}>
                {searchResults.data.data.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </>
          ) : (
            <div className={styles.emptyState}>
              <div className={styles.emptyIcon}>
                <Icon name="search-x" size={48} />
              </div>
              <h3 className={styles.emptyTitle}>
                {locale === 'ru' ? 'Ничего не найдено' : 'Эч нерсе табылган жок'}
              </h3>
              <p className={styles.emptyText}>
                {locale === 'ru' 
                  ? `По запросу "${searchQuery}" товары не найдены. Попробуйте изменить запрос или использовать другие ключевые слова.`
                  : `"${searchQuery}" издөө боюнча товарлар табылган жок. Башка сөз менен кайра аракет кылыңыз.`
                }
              </p>
              <button
                className={styles.backToCatalogButton}
                onClick={() => navigate('/catalog')}
              >
                {locale === 'ru' ? 'Вернуться в каталог' : 'Каталогго кайтуу'}
              </button>
            </div>
          )}
        </Container>
      </div>
    );
  }

  // Если нет поискового запроса, показываем категории как обычно
  return (
    <div className={styles.catalogPage}>
      <Container>
        <BackButton />
        <Breadcrumbs items={breadcrumbs} />
        <section ref={catalogIntroRef} className={styles.catalogIntro} aria-labelledby="catalog-title">
          <div className={styles.catalogIntroContent}>
            <span className={styles.catalogEyebrow}>KANS OPTOM · {t('nav.catalog')}</span>
            <h1 className={styles.title} id="catalog-title">{t('catalog.title')}</h1>
            <p className={styles.catalogDescription}>{t('catalog.description')}</p>
          </div>
          <div className={styles.catalogIntroVisual} aria-hidden="true">
            <img src="/catalog/Баннер каталог товаров.png" alt="" loading="lazy" />
          </div>
        </section>
        {categories.isLoading ? (
          <LoadingState message={t('common.loading')} />
        ) : categories.error ? (
          <ErrorState message={categories.error.message} onRetry={() => void categories.refetch()} />
        ) : categories.data?.data.length ? (
          <div className={styles.categoriesGrid}>
            {categories.data.data.map((category) => <CategoryCard key={category.id} category={category} locale={locale} count={category._count?.products ?? 0} />)}
          </div>
        ) : (
          <p>{locale === 'ru' ? 'Категории пока не добавлены.' : 'Азырынча бөлүмдөр кошула элек.'}</p>
        )}
      </Container>
    </div>
  );
}
