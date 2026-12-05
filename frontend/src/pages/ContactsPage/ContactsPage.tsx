import { MapPin, Phone, Mail, Clock } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Container } from '@/components/Container';
import { BackButton } from '@/components/BackButton';
import { StoreMap } from '@/components/StoreMap';
import { useLocale } from '@/contexts/LocaleContext';
import { useInfoPageMetadata } from '@/hooks/usePageMetadata';
import { settingsApi, parseSettings } from '@/services/settings.api';
import styles from './ContactsPage.module.css';

export function ContactsPage() {
  const { t } = useLocale();
  
  // Set page metadata
  useInfoPageMetadata('meta.contacts.title', 'meta.contacts.description', '/contacts');

  const { data: settingsData } = useQuery({
    queryKey: ['settings', 'public'],
    queryFn: settingsApi.getPublic,
  });

  const settings = settingsData ? parseSettings(settingsData) : null;

  return (
    <div className={styles.contactsPage}>
      <Container size="wide">
        <BackButton />
        <h1 className={styles.title}>{t('contacts.title')}</h1>

        <div className={styles.content}>
          <div className={styles.leftColumn}>
            <section className={styles.section}>
              <h2 className={styles.sectionTitle}>Свяжитесь с нами</h2>
              
              <div className={styles.contactsList}>
                <div className={styles.contactItem}>
                  <div className={styles.contactIcon}>
                    <MapPin className={styles.icon} />
                  </div>
                  <div className={styles.contactInfo}>
                    <h3 className={styles.contactTitle}>Адрес</h3>
                    <p className={styles.contactText}>
                      {settings?.address || 'г. Ош, Кыргызстан'}
                    </p>
                    {settings?.social?.['2gis'] && (
                      <a 
                        href={settings.social['2gis']} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className={styles.linkButton}
                      >
                        <svg className={styles.linkIcon} viewBox="0 0 24 24" fill="currentColor">
                          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/>
                        </svg>
                        Открыть на 2ГИС
                      </a>
                    )}
                  </div>
                </div>

                <div className={styles.contactItem}>
                  <div className={styles.contactIcon}>
                    <Phone className={styles.icon} />
                  </div>
                  <div className={styles.contactInfo}>
                    <h3 className={styles.contactTitle}>Телефон</h3>
                    {settings?.phones && settings.phones.length > 0 ? (
                      settings.phones.map((phone, index) => (
                        <p key={index} className={styles.contactText}>
                          <a href={`tel:${phone.replace(/\s/g, '')}`} className={styles.phoneLink}>
                            {phone}
                          </a>
                          {index === 0 && (
                            <a 
                              href={settings.social?.whatsapp || `https://wa.me/${phone.replace(/\D/g, '')}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={styles.whatsappBadge}
                              title="WhatsApp"
                            >
                              <svg viewBox="0 0 24 24" fill="currentColor">
                                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                              </svg>
                            </a>
                          )}
                        </p>
                      ))
                    ) : (
                      <>
                        <p className={styles.contactText}>
                          +996 XXX XXX XXX
                        </p>
                        <p className={styles.contactNote}>
                          (Номер телефона будет добавлен)
                        </p>
                      </>
                    )}
                  </div>
                </div>

                <div className={styles.contactItem}>
                  <div className={styles.contactIcon}>
                    <Mail className={styles.icon} />
                  </div>
                  <div className={styles.contactInfo}>
                    <h3 className={styles.contactTitle}>Email</h3>
                    <p className={styles.contactText}>
                      <a href={`mailto:${settings?.email || 'info@ak-kagaz.kg'}`} className={styles.emailLink}>
                        {settings?.email || 'info@ak-kagaz.kg'}
                      </a>
                    </p>
                  </div>
                </div>

                <div className={styles.contactItem}>
                  <div className={styles.contactIcon}>
                    <Clock className={styles.icon} />
                  </div>
                  <div className={styles.contactInfo}>
                    <h3 className={styles.contactTitle}>Режим работы</h3>
                    <p className={styles.contactText}>
                      {settings?.workingHours || 'Ежедневно 08:00-20:00'}
                    </p>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <section className={styles.mapSection}>
            <div className={styles.mapHeader}>
              <h2 className={styles.sectionTitle}>{t('contacts.map.title')}</h2>
              <div className={styles.mapButtons}>
                {settings?.social?.['2gis'] && (
                  <a 
                    href={settings.social['2gis']} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className={styles.mapButton}
                  >
                    <svg className={styles.buttonIcon} viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/>
                    </svg>
                    2ГИС
                  </a>
                )}
                <a 
                  href={`https://www.google.com/maps/search/?api=1&query=${settings?.latitude},${settings?.longitude}`}
                  target="_blank" 
                  rel="noopener noreferrer"
                  className={styles.mapButton}
                >
                  <svg className={styles.buttonIcon} viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                  </svg>
                  Google Maps
                </a>
              </div>
            </div>
            {settings ? (
              <StoreMap
                latitude={settings.latitude}
                longitude={settings.longitude}
                zoom={settings.mapZoom}
                storeName="AK KAGAZ"
                address={settings.address}
              />
            ) : (
              <div className={styles.mapPlaceholder}>
                <p>{t('contacts.map.loading')}</p>
              </div>
            )}
          </section>
        </div>
      </Container>
    </div>
  );
}
