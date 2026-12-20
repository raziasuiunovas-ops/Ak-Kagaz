import { MapPin, Phone, Mail, Clock } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Container } from '@/components/Container';
import { BackButton } from '@/components/BackButton';
import { useLocale } from '@/contexts/LocaleContext';
import { useInfoPageMetadata } from '@/hooks/usePageMetadata';
import { settingsApi, parseBrandSettings } from '@/services/settings.api';
import { brand } from '@/config/brand';
import styles from './ContactsPage.module.css';

export function ContactsPage() {
  const { t, locale } = useLocale();
  useInfoPageMetadata('meta.contacts.title', 'meta.contacts.description', '/contacts');
  const { data } = useQuery({ queryKey: ['settings', 'public'], queryFn: settingsApi.getPublic });
  const settings = parseBrandSettings(data);
  const phones = settings?.phones.length ? settings.phones : brand.phones;
  const whatsapp = settings?.social.whatsapp || brand.whatsapp;
  const pending = locale === 'ru' ? 'Уточняется' : 'Такталууда';
  const items = [
    { icon: MapPin, title: locale === 'ru' ? 'Торговые площадки' : 'Соода жайлары', content: brand.locations[locale] },
    { icon: Phone, title: locale === 'ru' ? 'Телефон' : 'Телефон', content: phones.join(', ') },
    { icon: Mail, title: 'Email', content: settings?.email || pending },
    { icon: Clock, title: locale === 'ru' ? 'Часы работы' : 'Иш убактысы', content: settings?.workingHours || pending },
  ];

  return (
    <div className={styles.contactsPage}>
      <Container size="wide">
        <BackButton />
        <h1 className={styles.title}>{t('contacts.title')}</h1>
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>{locale === 'ru' ? 'Связь с магазином' : 'Дүкөн менен байланыш'}</h2>
          <div className={styles.contactsList}>
            {items.map(({ icon: Icon, title, content }) => (
              <div className={styles.contactItem} key={title}>
                <div className={styles.contactIcon}><Icon className={styles.icon} /></div>
                <div className={styles.contactInfo}>
                  <h3 className={styles.contactTitle}>{title}</h3>
                  <p className={styles.contactText}>
                    {title === 'Email' && settings?.email ? <a href={`mailto:${settings.email}`}>{settings.email}</a>
                      : Icon === Phone && phones.length ? phones.map((phone, index) => (
                        <span key={phone}>{index > 0 && ', '}<a href={`tel:${phone.replace(/\s/g, '')}`}>{phone}</a></span>
                      )) : content}
                  </p>
                </div>
              </div>
            ))}
          </div>
          {whatsapp && <a className={styles.mapButton} href={whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
        </section>
      </Container>
    </div>
  );
}
