import { Award, Crown, Medal, UserRound } from 'lucide-react';
import styles from './CustomerTierBadge.module.css';

export type CustomerTier = 'REGULAR' | 'SILVER' | 'GOLD' | 'VIP';

const tierContent: Record<CustomerTier, { label: string; icon: typeof UserRound; className: string }> = {
  REGULAR: { label: 'Без уровня', icon: UserRound, className: styles.regular ?? '' },
  SILVER: { label: 'SILVER', icon: Medal, className: styles.silver ?? '' },
  GOLD: { label: 'GOLD', icon: Award, className: styles.gold ?? '' },
  VIP: { label: 'VIP', icon: Crown, className: styles.vip ?? '' },
};

export function CustomerTierBadge({ tier }: { tier: CustomerTier }) {
  const content = tierContent[tier] ?? tierContent.REGULAR;
  const Icon = content.icon;
  return (
    <span className={`${styles.badge} ${content.className}`}>
      <Icon size={15} aria-hidden="true" />
      {content.label}
    </span>
  );
}
