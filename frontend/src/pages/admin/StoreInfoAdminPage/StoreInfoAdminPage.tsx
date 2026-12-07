import { useId, useState } from 'react';
import { ArrowLeft, Check, Clock3, Edit3, Image as ImageIcon, Mail, MapPin, Phone, Plus, Save, Store, Trash2, Upload, X } from 'lucide-react';
import {
  useStoreInfo,
  useCreateStoreInfo,
  useUpdateStoreInfo,
  useDeleteStoreInfo,
  useUploadStoreInfoImage,
} from '@/hooks/useStoreInfo';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import styles from './StoreInfoAdminPage.module.css';
import type { StoreInfo, CreateStoreInfoDto } from '@/types/store-info';

type Feedback = { type: 'success' | 'error'; message: string };

const emptyForm: Partial<CreateStoreInfoDto> = {
  key: 'main',
  titleRu: '',
  titleKy: '',
  descriptionRu: '',
  descriptionKy: '',
  address: '',
  phone: '',
  email: '',
  workingHours: '',
  imageUrl: '',
  isActive: true,
};

function getImageSrc(imageUrl?: string | null) {
  if (!imageUrl) return '';
  if (imageUrl.startsWith('data:') || imageUrl.startsWith('http')) return imageUrl;
  return `${import.meta.env.VITE_API_URL || 'http://localhost:4000'}${imageUrl}`;
}

function getErrorMessage(error: any) {
  const message = error?.response?.data?.message ?? error?.message;
  return Array.isArray(message) ? message.join(', ') : message || 'Не удалось выполнить действие. Попробуйте ещё раз.';
}

function StoreField({ icon: Icon, label, value }: { icon: typeof MapPin; label: string; value?: string | null }) {
  if (!value) return null;
  return <div className={styles.contactItem}><span className={styles.contactIcon}><Icon size={17} /></span><div><span>{label}</span><strong>{value}</strong></div></div>;
}

export function StoreInfoAdminPage() {
  const imageInputId = useId();
  const [isEditing, setIsEditing] = useState(false);
  const [editingItem, setEditingItem] = useState<StoreInfo | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [formData, setFormData] = useState<Partial<CreateStoreInfoDto>>(emptyForm);

  const { data: storeInfoList, isLoading, error, refetch } = useStoreInfo();
  const createMutation = useCreateStoreInfo();
  const updateMutation = useUpdateStoreInfo(editingItem?.id || '');
  const deleteMutation = useDeleteStoreInfo();
  const uploadImageMutation = useUploadStoreInfoImage();
  const saving = createMutation.isPending || updateMutation.isPending;

  const handleEdit = (item: StoreInfo) => {
    setEditingItem(item);
    setFormData({
      key: item.key,
      titleRu: item.titleRu,
      titleKy: item.titleKy,
      descriptionRu: item.descriptionRu,
      descriptionKy: item.descriptionKy,
      address: item.address || '',
      phone: item.phone || '',
      email: item.email || '',
      workingHours: item.workingHours || '',
      imageUrl: item.imageUrl || '',
      isActive: item.isActive,
    });
    setPreviewImage(item.imageUrl || null);
    setFeedback(null);
    setIsEditing(true);
  };

  const handleCreate = () => {
    setIsCreating(true);
    setEditingItem(null);
    setFormData({ ...emptyForm });
    setPreviewImage(null);
    setFeedback(null);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setIsCreating(false);
    setEditingItem(null);
    setFormData({ ...emptyForm });
    setPreviewImage(null);
    setFeedback(null);
  };

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFeedback({ type: 'error', message: 'Выберите файл изображения.' });
      event.target.value = '';
      return;
    }

    const previousPreview = previewImage;
    const reader = new FileReader();
    reader.onloadend = () => setPreviewImage(reader.result as string);
    reader.readAsDataURL(file);

    setUploadingImage(true);
    setFeedback(null);
    try {
      const result = await uploadImageMutation.mutateAsync(file);
      setFormData((previous) => ({ ...previous, imageUrl: result.imageUrl }));
      setPreviewImage(result.imageUrl);
      setFeedback({ type: 'success', message: 'Изображение загружено. Сохраните форму, чтобы применить изменения.' });
    } catch (uploadError) {
      setPreviewImage(previousPreview);
      setFeedback({ type: 'error', message: `Не удалось загрузить изображение: ${getErrorMessage(uploadError)}` });
    } finally {
      setUploadingImage(false);
      event.target.value = '';
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFeedback(null);
    try {
      if (isCreating) {
        await createMutation.mutateAsync(formData as CreateStoreInfoDto);
      } else if (editingItem) {
        await updateMutation.mutateAsync(formData);
      }
      handleCancel();
      setFeedback({ type: 'success', message: isCreating ? 'Информация о магазине создана.' : 'Изменения сохранены.' });
      void refetch();
    } catch (saveError) {
      setFeedback({ type: 'error', message: `Не удалось сохранить информацию: ${getErrorMessage(saveError)}` });
    }
  };

  const handleDelete = async (item: StoreInfo) => {
    if (!window.confirm(`Удалить информацию «${item.titleRu}»? Это действие нельзя отменить.`)) return;
    setFeedback(null);
    try {
      await deleteMutation.mutateAsync(item.id);
      setFeedback({ type: 'success', message: 'Информация о магазине удалена.' });
      void refetch();
    } catch (deleteError) {
      setFeedback({ type: 'error', message: `Не удалось удалить информацию: ${getErrorMessage(deleteError)}` });
    }
  };

  if (isLoading) {
    return <main className={styles.page}><LoadingState message="Загрузка информации о магазине…" /></main>;
  }

  if (error) {
    return <main className={styles.page}><ErrorState message="Не удалось загрузить информацию о магазине" onRetry={() => void refetch()} /></main>;
  }

  if (isEditing || isCreating) {
    return (
      <main className={styles.page}>
        <div className={styles.header}>
          <div className={styles.headingText}>
            <button type="button" onClick={handleCancel} className={styles.backButton}><ArrowLeft size={18} /> К списку</button>
            <h1 className={styles.title}>{isCreating ? 'Новая информация о магазине' : 'Редактирование магазина'}</h1>
            <p className={styles.subtitle}>Заполните тексты на русском и кыргызском, проверьте контакты и обложку.</p>
          </div>
          <span className={styles.formStep}><Store size={16} /> Информация для сайта</span>
        </div>

        {feedback && <div className={`${styles.notice} ${feedback.type === 'error' ? styles.noticeError : styles.noticeSuccess}`} role={feedback.type === 'error' ? 'alert' : 'status'}>{feedback.message}</div>}

        <form onSubmit={handleSubmit} className={styles.form}>
          <section className={styles.formSection} aria-labelledby="store-main-heading">
            <div className={styles.sectionHeading}><span className={styles.sectionNumber}>01</span><div><h2 id="store-main-heading">Основная информация</h2><p>Ключ записи и её видимость на сайте</p></div></div>
            <div className={styles.formGrid}>
              <label className={styles.field}>
                <span>Ключ записи <span className={styles.required}>*</span></span>
                <input type="text" value={formData.key || ''} onChange={(event) => setFormData({ ...formData, key: event.target.value })} required disabled={!isCreating} />
                <small>Системный идентификатор. Для основной страницы используется «main».</small>
              </label>
              <label className={styles.visibilityField}>
                <span className={styles.visibilityCopy}><strong>Показывать информацию на сайте</strong><small>Выключите, чтобы временно скрыть эту запись.</small></span>
                <input type="checkbox" checked={Boolean(formData.isActive)} onChange={(event) => setFormData({ ...formData, isActive: event.target.checked })} />
              </label>
            </div>
          </section>

          <section className={styles.formSection} aria-labelledby="store-text-heading">
            <div className={styles.sectionHeading}><span className={styles.sectionNumber}>02</span><div><h2 id="store-text-heading">Заголовок и описание</h2><p>Обе языковые версии будут доступны на сайте</p></div></div>
            <div className={styles.languageGrid}>
              <div className={styles.languageCard}>
                <div className={styles.languageHeading}><span className={styles.languageBadge}>RU</span><strong>Русский</strong></div>
                <label className={styles.field}><span>Заголовок <span className={styles.required}>*</span></span><input type="text" value={formData.titleRu || ''} onChange={(event) => setFormData({ ...formData, titleRu: event.target.value })} required /></label>
                <label className={styles.field}><span>Описание <span className={styles.required}>*</span></span><textarea value={formData.descriptionRu || ''} onChange={(event) => setFormData({ ...formData, descriptionRu: event.target.value })} rows={6} required /></label>
              </div>
              <div className={styles.languageCard}>
                <div className={styles.languageHeading}><span className={`${styles.languageBadge} ${styles.kyrgyzBadge}`}>KG</span><strong>Кыргызча</strong></div>
                <label className={styles.field}><span>Аталышы <span className={styles.required}>*</span></span><input type="text" value={formData.titleKy || ''} onChange={(event) => setFormData({ ...formData, titleKy: event.target.value })} required /></label>
                <label className={styles.field}><span>Сүрөттөмө <span className={styles.required}>*</span></span><textarea value={formData.descriptionKy || ''} onChange={(event) => setFormData({ ...formData, descriptionKy: event.target.value })} rows={6} required /></label>
              </div>
            </div>
          </section>

          <section className={styles.formSection} aria-labelledby="store-contacts-heading">
            <div className={styles.sectionHeading}><span className={styles.sectionNumber}>03</span><div><h2 id="store-contacts-heading">Контакты и часы работы</h2><p>Эти поля необязательны — заполняйте только актуальные данные</p></div></div>
            <div className={styles.formGrid}>
              <label className={styles.field}><span>Адрес</span><input type="text" value={formData.address || ''} onChange={(event) => setFormData({ ...formData, address: event.target.value })} placeholder="Город, улица, номер здания" /></label>
              <label className={styles.field}><span>Телефон</span><input type="tel" value={formData.phone || ''} onChange={(event) => setFormData({ ...formData, phone: event.target.value })} placeholder="+996 …" /></label>
              <label className={styles.field}><span>Email</span><input type="email" value={formData.email || ''} onChange={(event) => setFormData({ ...formData, email: event.target.value })} placeholder="info@example.kg" /></label>
              <label className={styles.field}><span>Часы работы</span><input type="text" value={formData.workingHours || ''} onChange={(event) => setFormData({ ...formData, workingHours: event.target.value })} placeholder="Пн–Сб: 9:00–18:00" /></label>
            </div>
          </section>

          <section className={styles.formSection} aria-labelledby="store-image-heading">
            <div className={styles.sectionHeading}><span className={styles.sectionNumber}>04</span><div><h2 id="store-image-heading">Обложка магазина</h2><p>Загрузите изображение, которое будет показано в блоке о магазине</p></div></div>
            <div className={styles.mediaEditor}>
              <div className={styles.imageUpload}>
                <input type="file" accept="image/*" onChange={(event) => void handleImageUpload(event)} className={styles.fileInput} id={imageInputId} disabled={uploadingImage} />
                <label htmlFor={imageInputId} className={styles.uploadButton}>
                  <Upload size={18} />{uploadingImage ? 'Загружаю изображение…' : previewImage ? 'Заменить изображение' : 'Выбрать изображение'}
                </label>
                <span className={styles.uploadHint}>Поддерживаются изображения JPG, PNG и WebP.</span>
                {formData.imageUrl && <span className={styles.uploadReady}><Check size={15} /> Файл загружен; сохраните форму</span>}
              </div>
              <div className={styles.imagePreview}>
                {previewImage ? <img src={getImageSrc(previewImage)} alt="Предварительный просмотр обложки магазина" /> : <div className={styles.imagePlaceholder}><ImageIcon size={30} /><span>Предпросмотр появится здесь</span></div>}
              </div>
            </div>
          </section>

          <div className={styles.formActions}>
            <span>{uploadingImage ? 'Дождитесь завершения загрузки изображения.' : 'Сохранение сразу обновит информацию, подключённую к сайту.'}</span>
            <div>
              <button type="button" onClick={handleCancel} className={styles.cancelButtonSecondary} disabled={saving || uploadingImage}><X size={17} /> Отмена</button>
              <button type="submit" className={styles.submitButton} disabled={saving || uploadingImage}>
                <Save size={17} />{saving ? 'Сохраняю…' : 'Сохранить изменения'}
              </button>
            </div>
          </div>
        </form>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <div className={styles.header}>
        <div className={styles.headingText}>
          <span className={styles.eyebrow}>СОДЕРЖИМОЕ САЙТА</span>
          <h1 className={styles.title}>Информация о магазине</h1>
          <p className={styles.subtitle}>Редактируйте блок магазина для главной страницы и раздела «О нас».</p>
        </div>
        {(!storeInfoList || storeInfoList.length === 0) && <button type="button" onClick={handleCreate} className={styles.createButton}><Plus size={19} /> Добавить информацию</button>}
      </div>

      {feedback && <div className={`${styles.notice} ${feedback.type === 'error' ? styles.noticeError : styles.noticeSuccess}`} role={feedback.type === 'error' ? 'alert' : 'status'}>{feedback.message}</div>}

      {storeInfoList && storeInfoList.length > 0 ? (
        <div className={styles.list}>
          {storeInfoList.map((item) => {
            const isExpanded = expandedItemId === item.id;
            return (
              <article key={item.id} className={styles.card}>
                <div className={styles.cardImage}>
                  {item.imageUrl ? <img src={getImageSrc(item.imageUrl)} alt={`Обложка: ${item.titleRu}`} /> : <div className={styles.imagePlaceholder}><ImageIcon size={30} /><span>Обложка не добавлена</span></div>}
                </div>
                <div className={styles.cardContent}>
                  <div className={styles.cardHeader}>
                    <div className={styles.cardTitles}><span className={styles.cardKey}>Ключ: {item.key}</span><h2 className={styles.cardTitle}>{item.titleRu}</h2><p className={styles.cardSubtitle}>{item.titleKy}</p></div>
                    <span className={item.isActive ? styles.badgeActive : styles.badgeInactive}>{item.isActive ? 'Активно на сайте' : 'Скрыто на сайте'}</span>
                  </div>
                  <div className={styles.descriptionPair}>
                    <p className={isExpanded ? styles.descriptionExpanded : styles.descriptionText}><span className={styles.descriptionLanguage}>RU</span>{item.descriptionRu}</p>
                    <p className={isExpanded ? styles.descriptionExpanded : styles.descriptionText}><span className={`${styles.descriptionLanguage} ${styles.descriptionLanguageKg}`}>KG</span>{item.descriptionKy}</p>
                  </div>
                  {(item.descriptionRu.length > 220 || item.descriptionKy.length > 220) && <button type="button" className={styles.showMoreButton} onClick={() => setExpandedItemId(isExpanded ? null : item.id)}>{isExpanded ? 'Свернуть описания' : 'Показать описания полностью'}</button>}
                  <div className={styles.contactList}>
                    <StoreField icon={MapPin} label="Адрес" value={item.address} />
                    <StoreField icon={Phone} label="Телефон" value={item.phone} />
                    <StoreField icon={Mail} label="Email" value={item.email} />
                    <StoreField icon={Clock3} label="Часы работы" value={item.workingHours} />
                  </div>
                  <div className={styles.cardFooter}>
                    <span className={styles.updatedAt}>Обновлено {new Intl.DateTimeFormat('ru-KG', { dateStyle: 'medium', timeZone: 'Asia/Bishkek' }).format(new Date(item.updatedAt))}</span>
                    <div className={styles.cardActions}>
                      <button type="button" onClick={() => handleEdit(item)} className={styles.editButton}><Edit3 size={17} /> Редактировать</button>
                      <button type="button" onClick={() => void handleDelete(item)} className={styles.deleteButton} disabled={deleteMutation.isPending}><Trash2 size={17} /> Удалить</button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <section className={styles.emptyState}>
          <span className={styles.emptyIcon}><Store size={25} /></span>
          <h2>Информация о магазине ещё не добавлена</h2>
          <p>Создайте запись, чтобы блок магазина появился на главной странице и в разделе «О нас».</p>
          <button type="button" onClick={handleCreate} className={styles.createButton}><Plus size={18} /> Добавить информацию</button>
        </section>
      )}
    </main>
  );
}
