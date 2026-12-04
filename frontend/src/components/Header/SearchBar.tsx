import { useState, useEffect, useRef, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { useLocale } from '@/contexts/LocaleContext';
import styles from './SearchBar.module.css';

interface SearchBarProps {
  onClose: () => void;
}

// Популярные поисковые запросы
const POPULAR_SEARCHES = {
  ru: [
    { text: 'Книги', query: 'книги' },
    { text: 'Тетради', query: 'тетради' },
    { text: 'Канцелярские товары', query: 'канцелярия' },
    { text: 'Детские книги', query: 'детские книги' },
    { text: 'Журналы', query: 'журналы' },
    { text: 'Ручки', query: 'ручки' },
    { text: 'Блокноты', query: 'блокноты' },
  ],
  ky: [
    { text: 'Китептер', query: 'китептер' },
    { text: 'Дептерлер', query: 'дептерлер' },
    { text: 'Кеңсе товарлары', query: 'кеңсе товарлары' },
    { text: 'Балдар китептери', query: 'балдар китептери' },
    { text: 'Журналдар', query: 'журналдар' },
    { text: 'Калемдер', query: 'калемдер' },
    { text: 'Блокноттор', query: 'блокноттор' },
  ],
};

export function SearchBar({ onClose }: SearchBarProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { locale } = useLocale();

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      navigate(`/catalog?search=${encodeURIComponent(query)}`);
      onClose();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    }
  };

  const handlePopularSearch = (searchQuery: string) => {
    navigate(`/catalog?search=${encodeURIComponent(searchQuery)}`);
    onClose();
  };

  const popularSearches = POPULAR_SEARCHES[locale];
  const placeholder = locale === 'ru' ? 'Поиск товаров...' : 'Товарларды издөө...';
  const popularTitle = locale === 'ru' ? 'Популярные поисковые запросы' : 'Популярдуу издөө запросдору';
  const searchPrompt = locale === 'ru' ? 'Введите запрос для поиска' : 'Издөө үчүн сөздөрдү жазыңыз';

  return (
    <>
      {/* Backdrop with blur */}
      <div className={styles.backdrop} onClick={onClose} />

      {/* Search Container */}
      <div className={styles.searchContainer}>
        <div className={styles.searchContent}>
          {/* Search Input Card */}
          <div className={styles.searchCard}>
            <form className={styles.searchForm} onSubmit={handleSubmit}>
              <div className={styles.inputWrapper}>
                <Icon name="search" className={styles.searchIcon} />
                <input
                  ref={inputRef}
                  type="text"
                  className={styles.searchInput}
                  placeholder={placeholder}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleKeyDown}
                  autoComplete="off"
                />
              </div>
              <button
                type="button"
                className={styles.closeButton}
                onClick={onClose}
                aria-label="Закрыть"
              >
                <Icon name="close" className={styles.closeIcon} />
              </button>
            </form>

            {/* Popular Searches Section */}
            {!query && (
              <>
                <div className={styles.popularSection}>
                  <div className={styles.popularHeader}>
                    <div className={styles.orangeLine} />
                    <h3 className={styles.popularTitle}>{popularTitle}</h3>
                  </div>
                  <div className={styles.tagsContainer}>
                    {popularSearches.map((item, index) => (
                      <button
                        key={index}
                        className={styles.tag}
                        onClick={() => handlePopularSearch(item.query)}
                        type="button"
                      >
                        {item.text}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={styles.divider} />

                {/* Empty State with Illustration */}
                <div className={styles.emptyState}>
                  <div className={styles.illustration}>
                    <svg
                      className={styles.illustrationSvg}
                      viewBox="0 0 200 200"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      {/* Document/Paper */}
                      <rect
                        x="40"
                        y="30"
                        width="100"
                        height="130"
                        rx="8"
                        fill="#E3F2FD"
                        stroke="#90CAF9"
                        strokeWidth="2"
                      />
                      <rect x="55" y="50" width="70" height="4" rx="2" fill="#BBDEFB" />
                      <rect x="55" y="65" width="60" height="4" rx="2" fill="#BBDEFB" />
                      <rect x="55" y="80" width="65" height="4" rx="2" fill="#BBDEFB" />
                      <rect x="55" y="95" width="55" height="4" rx="2" fill="#BBDEFB" />
                      <rect x="55" y="110" width="68" height="4" rx="2" fill="#BBDEFB" />
                      <rect x="55" y="125" width="50" height="4" rx="2" fill="#BBDEFB" />
                      
                      {/* Magnifying Glass */}
                      <circle
                        cx="130"
                        cy="100"
                        r="35"
                        fill="white"
                        stroke="#42A5F5"
                        strokeWidth="6"
                      />
                      <circle
                        cx="130"
                        cy="100"
                        r="28"
                        fill="#E3F2FD"
                      />
                      <line
                        x1="155"
                        y1="125"
                        x2="175"
                        y2="145"
                        stroke="#42A5F5"
                        strokeWidth="8"
                        strokeLinecap="round"
                      />
                      
                      {/* Orange accent */}
                      <circle cx="155" cy="55" r="8" fill="#FF9800" opacity="0.8" />
                      <circle cx="165" cy="45" r="5" fill="#FFB74D" opacity="0.6" />
                    </svg>
                  </div>
                  <p className={styles.emptyText}>{searchPrompt}</p>
                </div>
              </>
            )}

            {/* Search Results (when typing) */}
            {query && (
              <div className={styles.resultsContainer}>
                <div className={styles.searchingText}>
                  {locale === 'ru' ? 'Поиск...' : 'Издөө...'}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
