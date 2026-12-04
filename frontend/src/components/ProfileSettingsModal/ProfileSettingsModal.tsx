import { useState, useRef, FormEvent } from 'react';
import { X, Upload, Camera } from 'lucide-react';
import { useLocale } from '@/contexts/LocaleContext';
import styles from './ProfileSettingsModal.module.css';

interface ProfileSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentAvatarUrl?: string | null;
  onSave: (avatarData: { type: 'upload' | 'preset'; value: string }) => Promise<void>;
}

// Готовые аватары АК КАГАЗ
const PRESET_AVATARS = [
  '/avatars/reader.svg',
  '/avatars/book-lover.svg',
  '/avatars/creative.svg',
  '/avatars/student.svg',
  '/avatars/book-world.svg',
  '/avatars/floral.svg',
];

export function ProfileSettingsModal({
  isOpen,
  onClose,
  currentAvatarUrl,
  onSave,
}: ProfileSettingsModalProps) {
  const { locale } = useLocale();
  const [activeTab, setActiveTab] = useState<'upload' | 'preset'>('upload');
  const [previewUrl, setPreviewUrl] = useState<string | null>(currentAvatarUrl || null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Валидация
    const maxSize = 5 * 1024 * 1024; // 5MB
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

    if (!allowedTypes.includes(file.type)) {
      setError(
        locale === 'ru'
          ? 'Поддерживаются только JPG, PNG и WEBP'
          : 'Колдоого JPG, PNG жана WEBP форматтары гана алынат'
      );
      return;
    }

    if (file.size > maxSize) {
      setError(
        locale === 'ru'
          ? 'Максимальный размер файла — 5 МБ'
          : 'Файлдын максималдуу өлчөмү — 5 МБ'
      );
      return;
    }

    setError(null);
    setSelectedFile(file);
    setSelectedPreset(null);

    // Создаем preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setPreviewUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handlePresetSelect = (presetUrl: string) => {
    setSelectedPreset(presetUrl);
    setPreviewUrl(presetUrl);
    setSelectedFile(null);
    setError(null);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    
    if (!selectedFile && !selectedPreset) {
      setError(
        locale === 'ru'
          ? 'Выберите фотографию или готовый аватар'
          : 'Сүрөт же даяр аватар тандаңыз'
      );
      return;
    }

    setIsUploading(true);
    setError(null);

    try {
      if (selectedFile) {
        // Загружаем файл
        const formData = new FormData();
        formData.append('avatar', selectedFile);

        const response = await fetch('/api/users/me/profile/avatar', {
          method: 'POST',
          body: formData,
          credentials: 'include',
        });

        if (!response.ok) {
          throw new Error('Upload failed');
        }

        const data = await response.json();
        await onSave({ type: 'upload', value: data.avatarUrl });
      } else if (selectedPreset) {
        // Сохраняем preset
        await onSave({ type: 'preset', value: selectedPreset });
      }

      // Успех
      handleClose();
    } catch (err) {
      setError(
        locale === 'ru'
          ? 'Не удалось сохранить фотографию. Попробуйте снова.'
          : 'Сүрөттү сактоо мүмкүн болгон жок. Кайра аракет кылыңыз.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleClose = () => {
    setPreviewUrl(currentAvatarUrl || null);
    setSelectedFile(null);
    setSelectedPreset(null);
    setError(null);
    setActiveTab('upload');
    onClose();
  };

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      handleClose();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      handleClose();
    }
  };

  const title =
    locale === 'ru' ? 'Изменить фотографию профиля' : 'Профиль сүрөтүн өзгөртүү';
  const uploadTabLabel = locale === 'ru' ? 'Загрузить фото' : 'Фото жүктөө';
  const presetTabLabel = locale === 'ru' ? 'Готовые аватары' : 'Даяр шаблондор';
  const uploadPrompt =
    locale === 'ru' ? 'Выберите фотографию' : 'Сүрөттү тандаңыз';
  const uploadHint =
    locale === 'ru'
      ? 'JPG, PNG или WEBP. Максимум 5 МБ'
      : 'JPG, PNG же WEBP. Максимум 5 МБ';
  const closeLabel = locale === 'ru' ? 'Закрыть' : 'Жабуу';
  const saveLabel = locale === 'ru' ? 'Сохранить' : 'Сактоо';
  const savingLabel = locale === 'ru' ? 'Сохранение...' : 'Сакталууда...';

  return (
    <div
      className={styles.backdrop}
      onClick={handleBackdropClick}
      onKeyDown={handleKeyDown}
      role="dialog"
      aria-modal="true"
    >
      <div className={styles.modal}>
        {/* Header */}
        <div className={styles.header}>
          <h2 className={styles.title}>{title}</h2>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={handleClose}
            aria-label={closeLabel}
          >
            <X className={styles.closeIcon} />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSave} className={styles.content}>
          <div className={styles.previewSection}>
            <div className={styles.previewCircle}>
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Preview"
                  className={styles.previewImage}
                />
              ) : (
                <Camera className={styles.previewPlaceholder} />
              )}
            </div>
          </div>

          <div className={styles.selectSection}>
            {/* Tabs */}
            <div className={styles.tabs}>
              <button
                type="button"
                className={`${styles.tab} ${activeTab === 'upload' ? styles.tabActive : ''}`}
                onClick={() => setActiveTab('upload')}
              >
                {uploadTabLabel}
              </button>
              <button
                type="button"
                className={`${styles.tab} ${activeTab === 'preset' ? styles.tabActive : ''}`}
                onClick={() => setActiveTab('preset')}
              >
                {presetTabLabel}
              </button>
            </div>

            {/* Upload Tab */}
            {activeTab === 'upload' && (
              <div className={styles.uploadArea}>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  onChange={handleFileSelect}
                  className={styles.fileInput}
                  id="avatar-upload"
                />
                <label htmlFor="avatar-upload" className={styles.uploadLabel}>
                  <Upload className={styles.uploadIcon} />
                  <span className={styles.uploadText}>{uploadPrompt}</span>
                  <span className={styles.uploadHint}>{uploadHint}</span>
                </label>
              </div>
            )}

            {/* Preset Tab */}
            {activeTab === 'preset' && (
              <div className={styles.presetsGrid}>
                {PRESET_AVATARS.map((avatarUrl, index) => (
                  <button
                    key={index}
                    type="button"
                    className={`${styles.presetAvatar} ${
                      selectedPreset === avatarUrl ? styles.presetAvatarActive : ''
                    }`}
                    onClick={() => handlePresetSelect(avatarUrl)}
                  >
                    <img
                      src={avatarUrl}
                      alt={`Avatar ${index + 1}`}
                      className={styles.presetImage}
                    />
                  </button>
                ))}
              </div>
            )}

            {/* Error Message */}
            {error && <div className={styles.error}>{error}</div>}
          </div>

          {/* Footer */}
          <div className={styles.footer}>
            <button
              type="button"
              className={styles.cancelBtn}
              onClick={handleClose}
              disabled={isUploading}
            >
              {closeLabel}
            </button>
            <button
              type="submit"
              className={styles.saveBtn}
              disabled={isUploading || (!selectedFile && !selectedPreset)}
            >
              {isUploading ? savingLabel : saveLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
