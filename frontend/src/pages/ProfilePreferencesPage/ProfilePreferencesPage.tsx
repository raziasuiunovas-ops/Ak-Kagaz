import { FormEvent, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Plus, Pencil, Trash2 } from 'lucide-react';
import { Container } from '@/components/Container';
import { BackButton } from '@/components/BackButton';
import { useCurrentUser } from '@/hooks';
import { useLocale } from '@/contexts/LocaleContext';
import { apiClient } from '@/services/api';
import styles from './ProfilePreferencesPage.module.css';

interface Address {
  id: string;
  label: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  region: string | null;
  postalCode: string | null;
  country: string;
  isDefault: boolean;
}

type AddressDraft = Omit<Address, 'id' | 'label' | 'addressLine2' | 'region' | 'postalCode'> & {
  label: string;
  addressLine2: string;
  region: string;
  postalCode: string;
};

const emptyAddress: AddressDraft = {
  label: '', addressLine1: '', addressLine2: '', city: '', region: '',
  postalCode: '', country: 'KG', isDefault: false,
};

function addressDraft(address: Address): AddressDraft {
  return {
    label: address.label ?? '', addressLine1: address.addressLine1,
    addressLine2: address.addressLine2 ?? '', city: address.city,
    region: address.region ?? '', postalCode: address.postalCode ?? '',
    country: address.country, isDefault: address.isDefault,
  };
}

function PersonalForm({ user, onSaved }: {
  user: { email: string; phone?: string | null; profile?: { firstName?: string | null; lastName?: string | null; middleName?: string | null; birthDate?: string | null; gender?: string | null } | null };
  onSaved: () => Promise<unknown>;
}) {
  const { locale } = useLocale();
  const tr = (ru: string, ky: string) => locale === 'ru' ? ru : ky;
  const [firstName, setFirstName] = useState(user.profile?.firstName ?? '');
  const [lastName, setLastName] = useState(user.profile?.lastName ?? '');
  const [middleName, setMiddleName] = useState(user.profile?.middleName ?? '');
  const [birthDate, setBirthDate] = useState(user.profile?.birthDate?.slice(0, 10) ?? '');
  const [gender, setGender] = useState(user.profile?.gender ?? '');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await apiClient.patch('/users/me/profile', {
        firstName: firstName.trim(), lastName: lastName.trim(), middleName: middleName.trim(),
        birthDate: birthDate ? birthDate + 'T00:00:00.000Z' : null,
        gender: gender || null,
      });
      await onSaved();
      setMessage(tr('Личные данные сохранены', 'Жеке маалыматтар сакталды'));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : tr('Не удалось сохранить данные', 'Маалыматтарды сактоо мүмкүн болгон жок'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className={styles.card} onSubmit={save}>
      <h2>{tr('Личные данные', 'Жеке маалыматтар')}</h2>
      <div className={styles.fields}>
        <label>{tr('Имя', 'Аты')}<input value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" /></label>
        <label>{tr('Фамилия', 'Фамилиясы')}<input value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" /></label>
        <label>{tr('Отчество', 'Атасынын аты')}<input value={middleName} onChange={(e) => setMiddleName(e.target.value)} autoComplete="additional-name" /></label>
        <label>{tr('Дата рождения', 'Туулган күнү')}<input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} autoComplete="bday" /></label>
        <label>{tr('Пол', 'Жынысы')}
          <select value={gender} onChange={(e) => setGender(e.target.value)}>
            <option value="">{tr('Не указан', 'Көрсөтүлгөн эмес')}</option>
            <option value="MALE">{tr('Мужской', 'Эркек')}</option>
            <option value="FEMALE">{tr('Женский', 'Аял')}</option>
            <option value="OTHER">{tr('Другой', 'Башка')}</option>
          </select>
        </label>
        <label>Email<input value={user.email} readOnly /></label>
        {user.phone && <label>{tr('Телефон', 'Телефон')}<input value={user.phone} readOnly /></label>}
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {message && <p className={styles.success} role="status">{message}</p>}
      <button className={styles.primary} type="submit" disabled={saving}>{tr('Сохранить данные', 'Маалыматтарды сактоо')}</button>
    </form>
  );
}

export function ProfilePreferencesPage() {
  const { locale } = useLocale();
  const tr = (ru: string, ky: string) => locale === 'ru' ? ru : ky;
  const { data: user, refetch } = useCurrentUser();
  const queryClient = useQueryClient();
  const addresses = useQuery({
    queryKey: ['profile', 'addresses', user?.id],
    queryFn: () => apiClient.get<Address[]>('/users/me/addresses'),
    enabled: Boolean(user?.id),
  });
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [draft, setDraft] = useState<AddressDraft>(emptyAddress);
  const [addressError, setAddressError] = useState('');
  const [addressMessage, setAddressMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const refreshAddresses = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['profile', 'addresses'] }),
      queryClient.invalidateQueries({ queryKey: ['checkout', 'addresses'] }),
    ]);
  };
  const startEdit = (address?: Address) => {
    setDraft(address ? addressDraft(address) : { ...emptyAddress, isDefault: !addresses.data?.length });
    setEditing(address?.id ?? 'new');
    setAddressError('');
    setAddressMessage('');
  };
  const saveAddress = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft.addressLine1.trim() || !draft.city.trim()) {
      setAddressError(tr('Укажите город и адрес', 'Шаарды жана даректи жазыңыз'));
      return;
    }
    setBusy(true);
    setAddressError('');
    try {
      const body = { ...draft, addressLine1: draft.addressLine1.trim(), city: draft.city.trim() };
      if (editing === 'new') await apiClient.post('/users/me/addresses', body);
      else await apiClient.patch('/users/me/addresses/' + editing, body);
      setEditing(null);
      setAddressMessage(tr('Адрес сохранён', 'Дарек сакталды'));
      await refreshAddresses();
    } catch (cause) {
      setAddressError(cause instanceof Error ? cause.message : tr('Не удалось сохранить адрес', 'Даректи сактоо мүмкүн болгон жок'));
    } finally {
      setBusy(false);
    }
  };
  const removeAddress = async (id: string) => {
    if (!window.confirm(tr('Удалить этот адрес?', 'Бул дарек өчүрүлсүнбү?'))) return;
    setBusy(true);
    setAddressError('');
    setAddressMessage('');
    try {
      await apiClient.delete('/users/me/addresses/' + id);
      if (editing === id) setEditing(null);
      setAddressMessage(tr('Адрес удалён', 'Дарек өчүрүлдү'));
      await refreshAddresses();
    } catch (cause) {
      setAddressError(cause instanceof Error ? cause.message : tr('Не удалось удалить адрес', 'Даректи өчүрүү мүмкүн болгон жок'));
    } finally {
      setBusy(false);
    }
  };
  const makeDefault = async (id: string) => {
    setBusy(true);
    setAddressError('');
    setAddressMessage('');
    try {
      await apiClient.patch('/users/me/addresses/' + id, { isDefault: true });
      await refreshAddresses();
      setAddressMessage(tr('Основной адрес изменён', 'Негизги дарек өзгөртүлдү'));
    } catch (cause) {
      setAddressError(cause instanceof Error ? cause.message : tr('Не удалось изменить адрес', 'Даректи өзгөртүү мүмкүн болгон жок'));
    } finally {
      setBusy(false);
    }
  };
  const changeDraft = (key: keyof AddressDraft, value: string | boolean) => setDraft((current) => ({ ...current, [key]: value }));

  return (
    <main className={styles.page}>
      <Container>
        <BackButton fallback="/profile" />
        <h1>{tr('Настройки профиля', 'Профилдин жөндөөлөрү')}</h1>
        <div className={styles.layout}>
          {user && <PersonalForm key={user.id} user={user} onSaved={() => refetch()} />}
          <section className={styles.card}>
            <div className={styles.sectionHeader}>
              <h2>{tr('Адреса доставки', 'Жеткирүү даректери')}</h2>
              <button className={styles.secondary} type="button" onClick={() => startEdit()} disabled={busy}><Plus size={16} />{tr('Добавить', 'Кошуу')}</button>
            </div>
            {addresses.isLoading && <p>{tr('Загрузка адресов…', 'Даректер жүктөлүүдө…')}</p>}
            {addresses.isError && <p className={styles.error} role="alert">{tr('Не удалось загрузить адреса', 'Даректерди жүктөө мүмкүн болгон жок')} <button type="button" onClick={() => void addresses.refetch()}>{tr('Повторить', 'Кайталоо')}</button></p>}
            {addresses.data?.length === 0 && <p className={styles.muted}>{tr('Сохранённых адресов пока нет.', 'Сакталган даректер азырынча жок.')}</p>}
            <div className={styles.addressList}>
              {addresses.data?.map((address) => (
                <article key={address.id} className={styles.addressCard}>
                  <div className={styles.addressTitle}><MapPin size={18} /><strong>{address.label || tr('Адрес', 'Дарек')}</strong>
                    {address.isDefault && <span className={styles.badge}>{tr('Основной', 'Негизги')}</span>}
                  </div>
                  <p>{[address.city, address.region, address.addressLine1, address.addressLine2, address.postalCode].filter(Boolean).join(', ')}</p>
                  <div className={styles.actions}>
                    <button type="button" onClick={() => startEdit(address)} disabled={busy}><Pencil size={15} />{tr('Изменить', 'Өзгөртүү')}</button>
                    {!address.isDefault && <button type="button" onClick={() => void makeDefault(address.id)} disabled={busy}>{tr('Сделать основным', 'Негизги кылуу')}</button>}
                    <button type="button" onClick={() => void removeAddress(address.id)} disabled={busy}><Trash2 size={15} />{tr('Удалить', 'Өчүрүү')}</button>
                  </div>
                </article>
              ))}
            </div>
            {editing && (
              <form className={styles.addressForm} onSubmit={saveAddress}>
                <h3>{editing === 'new' ? tr('Новый адрес', 'Жаңы дарек') : tr('Редактирование адреса', 'Даректи өзгөртүү')}</h3>
                <div className={styles.fields}>
                  {([
                    ['label', tr('Название', 'Аталышы')],
                    ['city', tr('Город', 'Шаар')],
                    ['addressLine1', tr('Улица, дом', 'Көчө, үй')],
                    ['addressLine2', tr('Квартира, офис', 'Батир, кеңсе')],
                    ['region', tr('Область', 'Облус')],
                    ['postalCode', tr('Индекс', 'Индекс')],
                    ['country', tr('Код страны', 'Өлкө коду')],
                  ] as const).map(([key, label]) => (
                    <label key={key}>{label}<input value={draft[key]} required={key === 'city' || key === 'addressLine1' || key === 'country'} minLength={key === 'country' ? 2 : undefined} maxLength={key === 'country' ? 2 : 200} onChange={(e) => changeDraft(key, e.target.value)} /></label>
                  ))}
                </div>
                <label className={styles.checkbox}><input type="checkbox" checked={draft.isDefault} onChange={(e) => changeDraft('isDefault', e.target.checked)} />{tr('Основной адрес', 'Негизги дарек')}</label>
                <div className={styles.actions}>
                  <button className={styles.primary} type="submit" disabled={busy}>{tr('Сохранить', 'Сактоо')}</button>
                  <button className={styles.secondary} type="button" onClick={() => setEditing(null)} disabled={busy}>{tr('Отмена', 'Жокко чыгаруу')}</button>
                </div>
              </form>
            )}
            {addressError && <p className={styles.error} role="alert">{addressError}</p>}
            {addressMessage && <p className={styles.success} role="status">{addressMessage}</p>}
          </section>
        </div>
      </Container>
    </main>
  );
}
