import { useState } from 'react';
import { Plus, Edit, Trash2, Upload, Save, X } from 'lucide-react';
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

export function StoreInfoAdminPage() {
  const [isEditing, setIsEditing] = useState(false);
  const [editingItem, setEditingItem] = useState<StoreInfo | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const { data: storeInfoList, isLoading, error, refetch } = useStoreInfo();
  const createMutation = useCreateStoreInfo();
  const updateMutation = useUpdateStoreInfo(editingItem?.id || '');
  const deleteMutation = useDeleteStoreInfo();
  const uploadImageMutation = useUploadStoreInfoImage();

  const [formData, setFormData] = useState<Partial<CreateStoreInfoDto>>({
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
  });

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
    setIsEditing(true);
  };

  const handleCreate = () => {
    setIsCreating(true);
    setFormData({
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
    });
    setPreviewImage(null);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setIsCreating(false);
    setEditingItem(null);
    setFormData({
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
    });
    setPreviewImage(null);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Show preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setPreviewImage(reader.result as string);
    };
    reader.readAsDataURL(file);

    // Upload to server
    setUploadingImage(true);
    try {
      const result = await uploadImageMutation.mutateAsync(file);
      setFormData((prev) => ({ ...prev, imageUrl: result.imageUrl }));
      console.log('Image uploaded successfully:', result.imageUrl);
    } catch (error: any) {
      console.error('Failed to upload image:', error);
      const errorMessage = error?.message || 'Неизвестная ошибка';
      alert(`Ошибка при загрузке изображения: ${errorMessage}`);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      if (isCreating) {
        await createMutation.mutateAsync(formData as CreateStoreInfoDto);
        alert('Информация создана успешно');
      } else if (editingItem) {
        await updateMutation.mutateAsync(formData);
        alert('Информация обновлена успешно');
      }
      handleCancel();
      void refetch();
    } catch (error: any) {
      console.error('Failed to save:', error);
      const errorMessage = error?.response?.data?.message || error?.message || 'Неизвестная ошибка';
      alert(`Ошибка при сохранении: ${errorMessage}`);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Вы уверены, что хотите удалить эту информацию?')) {
      return;
    }

    try {
      await deleteMutation.mutateAsync(id);
      alert('Информация удалена успешно');
      void refetch();
    } catch (error) {
      console.error('Failed to delete:', error);
      alert('Ошибка при удалении');
    }
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <LoadingState message="Загрузка информации о магазине..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.page}>
        <ErrorState message="Ошибка загрузки информации" onRetry={() => void refetch()} />
      </div>
    );
  }

  if (isEditing || isCreating) {
    return (
      <div className={styles.page}>
        <div className={styles.header}>
          <div>
            <h1 className={styles.title}>
              {isCreating ? 'Создать информацию о магазине' : 'Редактировать информацию'}
            </h1>
            <p className={styles.subtitle}>Заполните все поля для {isCreating ? 'создания' : 'обновления'} информации</p>
          </div>
          <button onClick={handleCancel} className={styles.cancelButton}>
            <X className={styles.buttonIcon} />
            Отмена
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label className={styles.label}>
                Ключ <span className={styles.required}>*</span>
              </label>
              <input
                type="text"
                value={formData.key}
                onChange={(e) => setFormData({ ...formData, key: e.target.value })}
                className={styles.input}
                required
                disabled={!isCreating}
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label}>
                Заголовок (Русский) <span className={styles.required}>*</span>
              </label>
              <input
                type="text"
                value={formData.titleRu}
                onChange={(e) => setFormData({ ...formData, titleRu: e.target.value })}
                className={styles.input}
                required
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label}>
                Заголовок (Кыргызский) <span className={styles.required}>*</span>
              </label>
              <input
                type="text"
                value={formData.titleKy}
                onChange={(e) => setFormData({ ...formData, titleKy: e.target.value })}
                className={styles.input}
                required
              />
            </div>

            <div className={styles.formGroupFull}>
              <label className={styles.label}>
                Описание (Русский) <span className={styles.required}>*</span>
              </label>
              <textarea
                value={formData.descriptionRu}
                onChange={(e) => setFormData({ ...formData, descriptionRu: e.target.value })}
                className={styles.textarea}
                rows={4}
                required
              />
            </div>

            <div className={styles.formGroupFull}>
              <label className={styles.label}>
                Описание (Кыргызский) <span className={styles.required}>*</span>
              </label>
              <textarea
                value={formData.descriptionKy}
                onChange={(e) => setFormData({ ...formData, descriptionKy: e.target.value })}
                className={styles.textarea}
                rows={4}
                required
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label}>Адрес</label>
              <input
                type="text"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                className={styles.input}
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label}>Телефон</label>
              <input
                type="text"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className={styles.input}
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label}>Email</label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className={styles.input}
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label}>Часы работы</label>
              <input
                type="text"
                value={formData.workingHours}
                onChange={(e) => setFormData({ ...formData, workingHours: e.target.value })}
                className={styles.input}
                placeholder="Пн-Сб: 9:00-18:00"
              />
            </div>

            <div className={styles.formGroupFull}>
              <label className={styles.label}>Изображение магазина</label>
              <div className={styles.imageUpload}>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className={styles.fileInput}
                  id="image-upload"
                  disabled={uploadingImage}
                />
                <label htmlFor="image-upload" className={styles.uploadButton}>
                  <Upload className={styles.buttonIcon} />
                  {uploadingImage ? 'Загрузка...' : 'Загрузить изображение'}
                </label>
                {previewImage && (
                  <div className={styles.imagePreview}>
                    <img
                      src={
                        previewImage.startsWith('data:') || previewImage.startsWith('http')
                          ? previewImage
                          : `${import.meta.env.VITE_API_URL || 'http://localhost:4000'}${previewImage}`
                      }
                      alt="Preview"
                      className={styles.previewImage}
                    />
                  </div>
                )}
              </div>
            </div>

            <div className={styles.formGroup}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  className={styles.checkbox}
                />
                Активно
              </label>
            </div>
          </div>

          <div className={styles.formActions}>
            <button type="submit" className={styles.submitButton} disabled={uploadingImage}>
              <Save className={styles.buttonIcon} />
              Сохранить
            </button>
            <button type="button" onClick={handleCancel} className={styles.cancelButtonSecondary}>
              Отмена
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Информация о магазине</h1>
          <p className={styles.subtitle}>Управление информацией о магазине для главной страницы и страницы "О нас"</p>
        </div>
        {(!storeInfoList || storeInfoList.length === 0) && (
          <button onClick={handleCreate} className={styles.createButton}>
            <Plus className={styles.buttonIcon} />
            Создать
          </button>
        )}
      </div>

      <div className={styles.grid}>
        {storeInfoList && storeInfoList.length > 0 ? (
          storeInfoList.map((item) => (
            <div key={item.id} className={styles.card}>
              {item.imageUrl && (
                <div className={styles.cardImage}>
                  <img
                    src={
                      item.imageUrl.startsWith('http')
                        ? item.imageUrl
                        : `${import.meta.env.VITE_API_URL || 'http://localhost:4000'}${item.imageUrl}`
                    }
                    alt={item.titleRu}
                  />
                </div>
              )}
              <div className={styles.cardContent}>
                <div className={styles.cardHeader}>
                  <div>
                    <h3 className={styles.cardTitle}>{item.titleRu}</h3>
                    <p className={styles.cardSubtitle}>{item.titleKy}</p>
                  </div>
                  <span className={item.isActive ? styles.badgeActive : styles.badgeInactive}>
                    {item.isActive ? 'Активно' : 'Неактивно'}
                  </span>
                </div>
                <p className={styles.cardDescription}>{item.descriptionRu.substring(0, 150)}...</p>
                {item.address && (
                  <p className={styles.cardInfo}>
                    <strong>Адрес:</strong> {item.address}
                  </p>
                )}
                {item.phone && (
                  <p className={styles.cardInfo}>
                    <strong>Телефон:</strong> {item.phone}
                  </p>
                )}
                {item.email && (
                  <p className={styles.cardInfo}>
                    <strong>Email:</strong> {item.email}
                  </p>
                )}
                {item.workingHours && (
                  <p className={styles.cardInfo}>
                    <strong>Часы работы:</strong> {item.workingHours}
                  </p>
                )}
                <div className={styles.cardActions}>
                  <button onClick={() => handleEdit(item)} className={styles.editButton}>
                    <Edit className={styles.buttonIcon} />
                    Редактировать
                  </button>
                  <button
                    onClick={() => void handleDelete(item.id)}
                    className={styles.deleteButton}
                    disabled={deleteMutation.isPending}
                  >
                    <Trash2 className={styles.buttonIcon} />
                    Удалить
                  </button>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className={styles.emptyState}>
            <p>Нет информации о магазине. Создайте первую запись!</p>
          </div>
        )}
      </div>
    </div>
  );
}
