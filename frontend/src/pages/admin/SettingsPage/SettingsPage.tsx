import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Edit3, Globe2, Search, Share2, X } from 'lucide-react';
import { settingsApi, type StoreSetting } from '@/services/settings.api';
import { useToast } from '@/contexts/ToastContext';
import { brand } from '@/config/brand';
import styles from './SettingsPage.module.css';

const settingNames: Record<string, string> = {
  'site.address': 'Адрес магазина',
  'site.description.ru': 'Описание сайта на русском',
  'site.description.ky': 'Описание сайта на кыргызском',
  'site.email': 'Электронная почта',
  'site.latitude': 'Широта магазина',
  'site.longitude': 'Долгота магазина',
  'site.working_hours': 'Часы работы',
  'site.map.zoom': 'Масштаб карты',
  'site.phone': 'Телефон магазина',
  'site.phone.1': 'Основной телефон',
  'site.phone.2': 'Дополнительный телефон',
  'site.phone.3': 'Дополнительный телефон',
  'social.instagram': 'Instagram',
  'social.whatsapp': 'WhatsApp',
  'social.2gis': 'Ссылка на 2ГИС',
};

const settingHints: Record<string, string> = {
  'site.address': 'Физический адрес магазина',
  'site.description.ru': 'Текст, который показывается на русском языке',
  'site.description.ky': 'Текст, который показывается на кыргызском языке',
  'site.email': 'Адрес электронной почты для связи с покупателями',
  'site.latitude': 'Координата магазина на карте',
  'site.longitude': 'Координата магазина на карте',
  'site.working_hours': 'График работы магазина',
  'site.map.zoom': 'Масштаб карты в блоке контактов',
};

const wordLabels: Record<string, string> = {
  address: 'Адрес', description: 'Описание', email: 'Электронная почта', latitude: 'Широта',
  longitude: 'Долгота', phone: 'Телефон', working_hours: 'Часы работы', working: 'Часы работы',
  hours: 'Часы работы', map: 'Карта', zoom: 'Масштаб', instagram: 'Instagram',
  whatsapp: 'WhatsApp', '2gis': '2ГИС', facebook: 'Facebook', youtube: 'YouTube',
  telegram: 'Telegram', tiktok: 'TikTok', ru: 'русский', ky: 'кыргызский',
};

function readableSettingName(key: string) {
  if (settingNames[key]) return settingNames[key];
  const withoutPrefix = key.replace(/^(site|social)\./, '');
  return withoutPrefix.split(/[._-]+/).filter(Boolean).map((part) => wordLabels[part] ?? part.charAt(0).toLocaleUpperCase('ru-KG') + part.slice(1)).join(' · ');
}

function readableSettingHint(setting: StoreSetting) {
  if (settingHints[setting.key]) return settingHints[setting.key];
  if (setting.description) return setting.description;
  return setting.key.startsWith('social.') ? 'Ссылка на страницу магазина в социальной сети' : 'Значение используется на страницах сайта';
}

function settingKind(key: string) {
  if (key.includes('description')) return 'textarea';
  if (key.includes('email')) return 'email';
  if (key.includes('phone')) return 'tel';
  if (key.includes('latitude') || key.includes('longitude') || key.endsWith('.zoom')) return 'number';
  return 'text';
}

function BrandContactsForm({ settings, onSaved }: { settings: StoreSetting[]; onSaved: () => void }) {
  const current = new Map(settings.map((setting) => [setting.key, setting.value]));
  const scopedKey = (key: string) => `site.kansoptom.${key.replace(/^site\./, '')}`;
  const active = current.get('site.kansoptom.name') === brand.name;
  const fields = [
    ['site.phone.1', 'Основной телефон'],
    ['site.phone.2', 'Дополнительный телефон'],
    ['site.phone.3', 'Третий телефон'],
    ['site.email', 'Email'],
    ['site.working_hours', 'Часы работы'],
    ['social.whatsapp', 'Ссылка WhatsApp'],
    ['social.instagram', 'Ссылка Instagram'],
    ['social.2gis', 'Ссылка 2ГИС'],
  ] as const;
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map(([key]) => [key, active ? current.get(scopedKey(key)) ?? '' : ''])));
  const { showToast } = useToast();
  const mutation = useMutation({
    mutationFn: () => settingsApi.bulkUpdate([
      ...fields.map(([key]) => ({ key: scopedKey(key), value: values[key] ?? '', type: 'GENERAL', isPublic: true })),
      { key: 'site.kansoptom.name', value: brand.name, type: 'GENERAL', isPublic: true },
    ]),
    onSuccess: () => { showToast({ type: 'success', message: 'Контакты сохранены' }); onSaved(); },
    onError: () => showToast({ type: 'error', message: 'Не удалось сохранить контакты' }),
  });
  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>Контакты {brand.name}</h2>
      <p className={styles.sectionDescription}>Заполните подтверждённые контакты. Пустые поля будут скрыты на сайте.</p>
      <form onSubmit={(event) => { event.preventDefault(); mutation.mutate(); }}>
        <div className={styles.settingsList}>
          {fields.map(([key, label]) => <label key={key} className={styles.settingItem}>
            <span className={styles.settingName}>{label}</span>
            <input className={styles.input} value={values[key] ?? ''} onChange={(event) => setValues((previous) => ({ ...previous, [key]: event.target.value }))} />
          </label>)}
        </div>
        <button type="submit" className={styles.saveBtn} disabled={mutation.isPending}>Сохранить контакты</button>
      </form>
    </section>
  );
}

function SettingsGroup({
  title, description, icon: Icon, settings, editingKey, editValue, pending, onEdit, onChange, onSave, onCancel,
}: {
  title: string;
  description: string;
  icon: typeof Globe2;
  settings: StoreSetting[];
  editingKey: string | null;
  editValue: string;
  pending: boolean;
  onEdit: (setting: StoreSetting) => void;
  onChange: (value: string) => void;
  onSave: (key: string) => void;
  onCancel: () => void;
}) {
  return (
    <section className={styles.section}>
      <div className={styles.sectionHeading}>
        <span className={styles.sectionIcon}><Icon size={19} /></span>
        <div><h2 className={styles.sectionTitle}>{title}</h2><p className={styles.sectionDescription}>{description}</p></div>
        <span className={styles.sectionCount}>{settings.length}</span>
      </div>
      {!settings.length ? <div className={styles.groupEmpty}>В этой группе пока нет настроек.</div> : (
        <div className={styles.settingsList}>
          {settings.map((setting) => {
            const isEditing = editingKey === setting.key;
            const kind = settingKind(setting.key);
            return (
              <article key={setting.key} className={`${styles.settingItem} ${isEditing ? styles.settingItemEditing : ''}`}>
                <div className={styles.settingInfo}>
                  <h3 className={styles.settingName}>{readableSettingName(setting.key)}</h3>
                  <p className={styles.settingDescription}>{readableSettingHint(setting)}</p>
                </div>
                {isEditing ? (
                  <div className={styles.editForm}>
                    {kind === 'textarea' ? (
                      <textarea rows={4} value={editValue} onChange={(event) => onChange(event.target.value)} className={styles.input} autoFocus aria-label={readableSettingName(setting.key)} />
                    ) : (
                      <input type={kind} step={kind === 'number' ? 'any' : undefined} value={editValue} onChange={(event) => onChange(event.target.value)} className={styles.input} autoFocus aria-label={readableSettingName(setting.key)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); onSave(setting.key); } }} />
                    )}
                    <div className={styles.editActions}>
                      <button type="button" onClick={() => onSave(setting.key)} className={styles.saveBtn} disabled={pending}>{pending ? 'Сохраняю…' : 'Сохранить'}</button>
                      <button type="button" onClick={onCancel} className={styles.cancelBtn} disabled={pending}><X size={15} /> Отмена</button>
                    </div>
                  </div>
                ) : (
                  <div className={styles.valueDisplay}>
                    <span className={`${styles.value} ${!setting.value ? styles.emptyValue : ''}`}>{setting.value || 'Не задано'}</span>
                    <button type="button" onClick={() => onEdit(setting)} className={styles.editBtn}><Edit3 size={16} /> Изменить</button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function SettingsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [search, setSearch] = useState('');
  const { data: settings, isLoading, error, refetch } = useQuery({ queryKey: ['settings', 'all'], queryFn: settingsApi.getAll });

  const updateMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) => settingsApi.update(key, value),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['settings'] });
      showToast({ type: 'success', message: 'Настройка обновлена' });
      setEditingKey(null);
      setEditValue('');
    },
    onError: () => showToast({ type: 'error', message: 'Не удалось обновить настройку' }),
  });

  const filteredSettings = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('ru-KG');
    const list = settings ?? [];
    if (!query) return list;
    return list.filter((setting) => `${readableSettingName(setting.key)} ${readableSettingHint(setting)} ${setting.value}`.toLocaleLowerCase('ru-KG').includes(query));
  }, [settings, search]);

  const contactSettings = filteredSettings.filter((setting) => setting.key.startsWith('site.') && !setting.key.startsWith('site.kansoptom.'));
  const socialSettings = filteredSettings.filter((setting) => setting.key.startsWith('social.'));
  const handleEdit = (setting: StoreSetting) => { setEditingKey(setting.key); setEditValue(setting.value); };
  const handleSave = (key: string) => updateMutation.mutate({ key, value: editValue });
  const handleCancel = () => { setEditingKey(null); setEditValue(''); };

  if (isLoading) return <main className={styles.page}><h1 className={styles.title}>Настройки сайта</h1><div className={styles.loading}>Загружаю настройки…</div></main>;
  if (error) return <main className={styles.page}><h1 className={styles.title}>Настройки сайта</h1><div className={styles.errorState}><strong>Не удалось загрузить настройки</strong><span>Проверьте подключение и попробуйте ещё раз.</span><button type="button" onClick={() => void refetch()}>Повторить</button></div></main>;

  return (
    <main className={styles.page}>
      <div className={styles.header}>
        <div><span className={styles.eyebrow}>УПРАВЛЕНИЕ САЙТОМ</span><h1 className={styles.title}>Настройки сайта</h1><p className={styles.subtitle}>Контакты, описание магазина и ссылки на социальные сети.</p></div>
        <label className={styles.searchBox}><Search size={18} /><span className={styles.visuallyHidden}>Поиск настроек</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Найти настройку" />{search && <button type="button" onClick={() => setSearch('')} aria-label="Очистить поиск"><X size={16} /></button>}</label>
      </div>

      {settings?.length === 0 && <div className={styles.emptyState}>Настройки пока не добавлены.</div>}
      {search && filteredSettings.length === 0 && <div className={styles.emptyState}>По запросу «{search}» ничего не найдено.</div>}

      <div className={styles.sections}>
        <BrandContactsForm settings={settings ?? []} onSaved={() => { void queryClient.invalidateQueries({ queryKey: ['settings'] }); }} />
        {contactSettings.length > 0 && <SettingsGroup title="Контакты и информация" description="Адрес, часы работы, координаты карты и тексты сайта" icon={Globe2} settings={contactSettings} editingKey={editingKey} editValue={editValue} pending={updateMutation.isPending} onEdit={handleEdit} onChange={setEditValue} onSave={handleSave} onCancel={handleCancel} />}
        {socialSettings.length > 0 && <SettingsGroup title="Социальные сети" description="Ссылки, которые используются в блоках связи и подвале сайта" icon={Share2} settings={socialSettings} editingKey={editingKey} editValue={editValue} pending={updateMutation.isPending} onEdit={handleEdit} onChange={setEditValue} onSave={handleSave} onCancel={handleCancel} />}
      </div>
    </main>
  );
}
