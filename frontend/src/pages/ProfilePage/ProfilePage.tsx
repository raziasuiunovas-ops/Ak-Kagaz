import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { User, Package, Heart, Settings, LogOut, Camera, Award, Crown, Medal, UserRound } from 'lucide-react';
import { Container } from '@/components/Container';
import { BackButton } from '@/components/BackButton';
import { LogoutConfirmModal } from '@/components/LogoutConfirmModal';
import { ProfileSettingsModal } from '@/components/ProfileSettingsModal/ProfileSettingsModal';
import { useCurrentUser, useLogout } from '@/hooks';
import { useLocale } from '@/contexts/LocaleContext';
import { apiClient } from '@/services/api';
import styles from './ProfilePage.module.css';

type CustomerTier = 'REGULAR' | 'SILVER' | 'GOLD' | 'VIP';

interface CustomerLoyalty {
  crmStatus: CustomerTier;
  totalSpent: number;
}

const tierAppearance: Record<CustomerTier, { icon: typeof UserRound; label: string; className: string }> = {
  REGULAR: { icon: UserRound, label: 'REGULAR', className: styles.tierRegular ?? '' },
  SILVER: { icon: Medal, label: 'SILVER', className: styles.tierSilver ?? '' },
  GOLD: { icon: Award, label: 'GOLD', className: styles.tierGold ?? '' },
  VIP: { icon: Crown, label: 'VIP', className: styles.tierVip ?? '' },
};

export function ProfilePage() {
  const { t, locale } = useLocale();
  const { data: user, refetch } = useCurrentUser();
  const logout = useLogout();
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const isCustomer = Boolean(user?.userRoles?.some((entry: { role: { name: string } }) => entry.role.name === 'CUSTOMER'));
  const loyalty = useQuery({
    queryKey: ['customer', 'loyalty', user?.id],
    queryFn: () => apiClient.get<CustomerLoyalty>('/users/me/loyalty'),
    enabled: isCustomer,
    staleTime: 0,
    refetchOnMount: 'always',
  });
  const tier = loyalty.data ? tierAppearance[loyalty.data.crmStatus] : undefined;
  const TierIcon = tier?.icon;

  const handleLogout = () => {
    setShowLogoutModal(false);
    logout();
  };

  const handleAvatarSave = async (avatarData: { type: 'upload' | 'preset'; value: string }) => {
    try {
      const token = localStorage.getItem('auth_token');
      const response = await fetch('/api/users/me/profile', {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          ...(token && { 'Authorization': `Bearer ${token}` })
        },
        credentials: 'include',
        body: JSON.stringify({ avatarUrl: avatarData.value }),
      });

      if (!response.ok) {
        throw new Error('Failed to update avatar');
      }

      await refetch();
    } catch (err) {
      console.error('Avatar update failed:', err);
      throw err;
    }
  };

  const fullName = [user?.profile?.firstName, user?.profile?.lastName]
    .filter(Boolean)
    .join(' ');
  const displayName = fullName || user?.email?.split('@')[0] || '';

  // Расчет процента заполненности профиля
  const calculateProgress = () => {
    let filled = 0;
    const total = 5;

    if (user?.profile?.firstName) filled++;
    if (user?.profile?.lastName) filled++;
    if (user?.profile?.phone) filled++;
    if (user?.profile?.avatarUrl) filled++;
    if (user?.email) filled++;

    return Math.round((filled / total) * 100);
  };

  const progress = calculateProgress();

  return (
    <div className={styles.profilePage}>
      <Container>
        <BackButton />
        <h1 className={styles.title}>{t('profile.title')}</h1>

        <div className={styles.profileGrid}>
          {/* Левая колонка - Профиль */}
          <div className={styles.leftColumn}>
            <div className={styles.profileCard}>
              {/* Аватар с кнопкой редактирования */}
              <div className={styles.avatarSection}>
                <div className={styles.avatarWrapper}>
                  {user?.profile?.avatarUrl ? (
                    <img
                      src={user.profile.avatarUrl}
                      alt={displayName}
                      className={styles.avatarImage}
                    />
                  ) : (
                    <div className={styles.avatarPlaceholder}>
                      <User className={styles.avatarIcon} />
                    </div>
                  )}
                  <button
                    className={styles.avatarEditBtn}
                    onClick={() => setShowAvatarModal(true)}
                    aria-label={t('profile.changeAvatar')}
                  >
                    <Camera className={styles.cameraIcon} />
                  </button>
                </div>
              </div>

              {/* Имя и email */}
              <div className={styles.userInfo}>
                <h2 className={styles.userName}>{displayName}</h2>
                <p className={styles.userEmail}>{user?.email}</p>
                {user?.customerNumber != null && (
                  <p className={styles.userEmail}>
                    {locale === 'ru' ? 'ID клиента' : 'Кардар ID'}: AK-{String(user.customerNumber).padStart(6, '0')}
                  </p>
                )}
                {tier && TierIcon && loyalty.data && (
                  <div className={styles.loyaltyCard}>
                    <span className={styles.loyaltyLabel}>{locale === 'ru' ? 'Статус покупателя' : 'Кардардын статусу'}</span>
                    <span className={styles.loyaltyBadge + ' ' + tier.className}>
                      <TierIcon size={17} aria-hidden="true" />
                      {loyalty.data.crmStatus === 'REGULAR' ? (locale === 'ru' ? 'Без уровня' : 'Деңгээл жок') : tier.label}
                    </span>
                    <span className={styles.loyaltyTotal}>
                      {locale === 'ru' ? 'Сумма покупок' : 'Сатып алуулардын суммасы'}: {new Intl.NumberFormat(locale === 'ru' ? 'ru-KG' : 'ky-KG').format(loyalty.data.totalSpent)} сом
                    </span>
                  </div>
                )}
              </div>

              {/* Прогресс заполнения профиля */}
              <div className={styles.progressSection}>
                <div className={styles.progressHeader}>
                  <span className={styles.progressLabel}>{t('profile.completeness')}</span>
                  <span className={styles.progressPercent}>{progress}%</span>
                </div>
                <div className={styles.progressBar}>
                  <div
                    className={styles.progressFill}
                    style={{ width: `${progress}%` }}
                  />
                </div>
                {progress < 100 && (
                  <p className={styles.progressHint}>{t('profile.completeHint')}</p>
                )}
              </div>
            </div>
          </div>

          {/* Правая колонка - Меню (сетка 2x2) */}
          <div className={styles.rightColumn}>
            <Link to="/profile/orders" className={styles.menuCard}>
              <div className={styles.menuIconCircle}>
                <Package className={styles.menuIcon} />
              </div>
              <div className={styles.menuContent}>
                <span className={styles.menuTitle}>{t('profile.orders')}</span>
                <span className={styles.menuSubtitle}>{t('profile.ordersSubtitle')}</span>
              </div>
            </Link>

            <Link to="/favorites" className={styles.menuCard}>
              <div className={styles.menuIconCircle}>
                <Heart className={styles.menuIcon} />
              </div>
              <div className={styles.menuContent}>
                <span className={styles.menuTitle}>{t('profile.favorites')}</span>
                <span className={styles.menuSubtitle}>{t('profile.favoritesSubtitle')}</span>
              </div>
            </Link>

            <Link to="/profile/settings" className={styles.menuCard}>
              <div className={styles.menuIconCircle}>
                <Settings className={styles.menuIcon} />
              </div>
              <div className={styles.menuContent}>
                <span className={styles.menuTitle}>{t('profile.settings')}</span>
                <span className={styles.menuSubtitle}>{t('profile.settingsSubtitle')}</span>
              </div>
            </Link>

            <button 
              className={`${styles.menuCard} ${styles.logoutCard}`}
              onClick={() => setShowLogoutModal(true)}
            >
              <div className={styles.menuIconCircle}>
                <LogOut className={styles.menuIcon} />
              </div>
              <div className={styles.menuContent}>
                <span className={styles.menuTitle}>{t('auth.logout')}</span>
                <span className={styles.menuSubtitle}>{t('profile.logoutSubtitle')}</span>
              </div>
            </button>
          </div>
        </div>

        <LogoutConfirmModal 
          isOpen={showLogoutModal}
          onClose={() => setShowLogoutModal(false)}
          onConfirm={handleLogout}
        />

        <ProfileSettingsModal
          isOpen={showAvatarModal}
          onClose={() => setShowAvatarModal(false)}
          currentAvatarUrl={user?.profile?.avatarUrl}
          onSave={handleAvatarSave}
        />
      </Container>
    </div>
  );
}
