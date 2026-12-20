import { useEffect, useState, useRef } from 'react';
import { NavLink } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { X } from 'lucide-react';
import { useCurrentUser } from '@/hooks';
import styles from './AdminSidebar.module.css';
import { BrandMark } from '@/components/BrandMark/BrandMark';
import { brand } from '@/config/brand';

interface AdminNavItem {
  path: string;
  label: string;
  icon: string;
  roles?: string[];
}

interface CurrentUserRoleData {
  userRoles?: Array<{ role: { name: string } }>;
}

interface AdminSidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AdminSidebar({ isOpen, onClose }: AdminSidebarProps) {
  const currentUserQuery = useCurrentUser();
  const currentUser = currentUserQuery.data as unknown as CurrentUserRoleData | undefined;
  const roleNames = currentUser?.userRoles?.map((entry) => entry.role.name) ?? [];
  const [isCollapsed, setIsCollapsed] = useState(() => {
    return localStorage.getItem('adminSidebarCollapsed') === 'true';
  });
  const sidebarRef = useRef<HTMLElement>(null);
  const touchStartX = useRef<number>(0);
  const touchCurrentX = useRef<number>(0);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    const handleToggle = (event: CustomEvent) => {
      setIsCollapsed(event.detail.collapsed);
    };

    window.addEventListener('toggleSidebar', handleToggle as EventListener);
    return () => {
      window.removeEventListener('toggleSidebar', handleToggle as EventListener);
    };
  }, []);

  // Swipe to close
  useEffect(() => {
    const sidebar = sidebarRef.current;
    if (!sidebar || !isOpen) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (!e.touches[0]) return;
      touchStartX.current = e.touches[0].clientX;
      touchCurrentX.current = e.touches[0].clientX;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!e.touches[0]) return;
      if (!isDragging) setIsDragging(true);
      touchCurrentX.current = e.touches[0].clientX;
      const diff = touchCurrentX.current - touchStartX.current;
      
      // Только свайп влево (закрытие)
      if (diff < 0) {
        sidebar.style.transform = `translateX(${diff}px)`;
      }
    };

    const handleTouchEnd = () => {
      const diff = touchCurrentX.current - touchStartX.current;
      
      // Если свайпнули больше 80px влево - закрываем
      if (diff < -80) {
        onClose();
      }
      
      // Возвращаем на место
      sidebar.style.transform = '';
      setIsDragging(false);
    };

    sidebar.addEventListener('touchstart', handleTouchStart);
    sidebar.addEventListener('touchmove', handleTouchMove);
    sidebar.addEventListener('touchend', handleTouchEnd);

    return () => {
      sidebar.removeEventListener('touchstart', handleTouchStart);
      sidebar.removeEventListener('touchmove', handleTouchMove);
      sidebar.removeEventListener('touchend', handleTouchEnd);
    };
  }, [isOpen, onClose, isDragging]);

  const menuItems: AdminNavItem[] = [
    { path: '/admin', label: 'Панель управления', icon: 'dashboard', roles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER'] },
    { path: '/admin/products', label: 'Товары', icon: 'inventory_2', roles: ['SUPER_ADMIN', 'ADMIN'] },
    { path: '/admin/categories', label: 'Категории', icon: 'folder_open', roles: ['SUPER_ADMIN', 'ADMIN'] },
    { path: '/admin/orders', label: 'Заказы', icon: 'shopping_cart', roles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER'] },
    { path: '/admin/customers', label: 'Покупатели', icon: 'people', roles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER'] },
    { path: '/admin/warehouse', label: 'Склад', icon: 'warehouse', roles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'WAREHOUSE'] },
    { path: '/admin/bundles', label: 'Наборы', icon: 'inventory', roles: ['SUPER_ADMIN', 'ADMIN'] },
    { path: '/admin/recommendations', label: 'Рекомендации', icon: 'recommend', roles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER'] },
    { path: '/admin/campaigns', label: 'Акции', icon: 'local_offer', roles: ['SUPER_ADMIN', 'ADMIN'] },
    { path: '/admin/reviews', label: 'Отзывы', icon: 'star', roles: ['SUPER_ADMIN', 'ADMIN'] },
    { path: '/admin/employees', label: 'Сотрудники', icon: 'badge', roles: ['SUPER_ADMIN', 'ADMIN'] },
    { path: '/admin/analytics', label: 'Аналитика', icon: 'analytics', roles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER'] },
    { path: '/admin/finance', label: 'Финансы', icon: 'account_balance_wallet', roles: ['SUPER_ADMIN', 'ADMIN', 'ACCOUNTANT'] },
    { path: '/admin/store-info', label: 'О магазине', icon: 'store', roles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'WAREHOUSE'] },
    { path: '/admin/settings', label: 'Настройки', icon: 'settings', roles: ['ADMIN'] },
  ];
  const visibleMenuItems = roleNames.length
    ? menuItems.filter((item) => !item.roles || item.roles.some((role) => roleNames.includes(role)))
    : menuItems;

  return (
    <aside 
      ref={sidebarRef}
      className={`${styles.sidebar} ${isOpen ? styles.open : ''} ${isCollapsed ? styles.collapsed : ''}`}
    >
      <div className={styles.sidebarHeader}>
        <div className={styles.logo}>
          <BrandMark className={styles.logoImage} />
          {!isCollapsed && <span className={styles.logoText}>{brand.name}</span>}
        </div>
        
        {/* Кнопка закрытия - показывается только на мобильных */}
        <button 
          className={styles.closeButton}
          onClick={onClose}
          aria-label="Закрыть меню"
        >
          <X size={24} />
        </button>
      </div>

      <nav className={styles.nav}>
        {visibleMenuItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/admin'}
            className={({ isActive }) =>
              `${styles.navItem} ${isActive ? styles.active : ''}`
            }
            onClick={onClose}
          >
            <Icon name={item.icon} size={20} className={styles.icon} />
            {!isCollapsed && <span className={styles.label}>{item.label}</span>}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
