import { useState, useRef, FormEvent, useEffect } from 'react';
import { X, Image as ImageIcon, Check } from 'lucide-react';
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
  { url: '/profile/Глянцевый глобус на стильной подставке.png', name: 'globe' },
  { url: '/profile/Набор акварели и кистей на бежевом фоне.png', name: 'palette' },
  { url: '/profile/Стопка книг с канцелярией.png', name: 'books' },
  { url: '/profile/Весёлый снежный барс с книгой.png', name: 'snowLeopard' },
  { url: '/profile/Мечтательница с книгами.png', name: 'girlReader' },
  { url: '/profile/Весёлый школьник с книгой и рюкзаком.png', name: 'boyStudent' },
];

// Утилита для создания квадратного изображения
function createSquareImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const size = Math.min(img.width, img.height);
        canvas.width = 400;
        canvas.height = 400;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context not available'));
          return;
        }
        
        // Центрированная обрезка
        const sourceX = (img.width - size) / 2;
        const sourceY = (img.height - size) / 2;
        
        ctx.drawImage(img, sourceX, sourceY, size, size, 0, 0, 400, 400);
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function ProfileSettingsModal({
  isOpen,
  onClose,
  onSave,
}: ProfileSettingsModalProps) {
  const { locale } = useLocale();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Блокировка скролла при открытом модальном окне
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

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
    setSelectedPreset(null);
    
    try {
      const croppedBase64 = await createSquareImage(file);
      setUploadedImage(croppedBase64);
    } catch (err) {
      setError(locale === 'ru' ? 'Ошибка обработки изображения' : 'Сүрөттү иштетүүдө ката');
    }
  };

  const handlePresetSelect = (presetUrl: string) => {
    setSelectedPreset(presetUrl);
    setUploadedImage(null);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    
    if (!uploadedImage && !selectedPreset) {
      setError(locale === 'ru' ? 'Выберите аватар' : 'Аватарды тандаңыз');
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      if (uploadedImage) {
        await onSave({ type: 'upload', value: uploadedImage });
      } else if (selectedPreset) {
        await onSave({ type: 'preset', value: selectedPreset });
      }
      onClose();
    } catch (err) {
      setError(
        locale === 'ru'
          ? 'Не удалось сохранить аватар'
          : 'Аватарды сактоо мүмкүн болбоду'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleClose = () => {
    if (isSaving) return;
    setUploadedImage(null);
    setSelectedPreset(null);
    setError(null);
    onClose();
  };

  return (
    <div className={styles.backdrop} onClick={handleClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <div>
            <h2 className={styles.title}>
              {locale === 'ru' ? 'Изменить аватар' : 'Аватарды өзгөртүү'}
            </h2>
          </div>
          <button
            onClick={handleClose}
            className={styles.closeBtn}
            disabled={isSaving}
            aria-label={locale === 'ru' ? 'Закрыть' : 'Жабуу'}
          >
            <X className={styles.closeIcon} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.content}>
          {/* Секция загрузки фото */}
          <div className={styles.uploadSection}>
            <h3 className={styles.sectionTitle}>
              {locale === 'ru' ? 'Загрузить фото' : 'Сүрөт жүктөө'}
            </h3>
            
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp"
              onChange={handleFileSelect}
              className={styles.fileInput}
            />
            
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={styles.uploadArea}
              disabled={isSaving}
              style={{ border: 'none', padding: 0 }}
            >
              <div className={styles.uploadLabel}>
                <div className={styles.uploadIcon}>
                  <ImageIcon />
                </div>
                <span className={styles.uploadText}>
                  {locale === 'ru' ? 'Выбрать с устройства' : 'Түзмөктөн тандоо'}
                </span>
              </div>
            </button>

            {uploadedImage && (
              <div className={styles.uploadedPreview}>
                <img
                  src={uploadedImage}
                  alt="Preview"
                  className={styles.uploadedImage}
                />
              </div>
            )}
          </div>

          <div className={styles.divider} />

          {/* Секция готовых аватаров */}
          <div className={styles.presetsSection}>
            <h3 className={styles.sectionTitle}>
              {locale === 'ru' ? 'Выбрать готовый' : 'Даяр аватарды тандоо'}
            </h3>
            
            <div className={styles.presetsGrid}>
              {PRESET_AVATARS.map((avatar) => (
                <button
                  key={avatar.url}
                  type="button"
                  onClick={() => handlePresetSelect(avatar.url)}
                  className={`${styles.presetAvatar} ${
                    selectedPreset === avatar.url ? styles.presetAvatarActive : ''
                  }`}
                  disabled={isSaving}
                >
                  <img
                    src={avatar.url}
                    alt={avatar.name}
                    className={styles.presetImage}
                  />
                  {selectedPreset === avatar.url && (
                    <div className={styles.selectedBadge}>
                      <Check className={styles.checkIcon} />
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className={styles.error} role="alert">
              {error}
            </div>
          )}

          <div className={styles.footer}>
            <button
              type="button"
              onClick={handleClose}
              className={styles.cancelBtn}
              disabled={isSaving}
            >
              {locale === 'ru' ? 'Отмена' : 'Жокко чыгаруу'}
            </button>
            <button
              type="submit"
              className={styles.saveBtn}
              disabled={isSaving || (!uploadedImage && !selectedPreset)}
            >
              {isSaving
                ? locale === 'ru'
                  ? 'Сохранение...'
                  : 'Сакталууда...'
                : locale === 'ru'
                ? 'Сохранить'
                : 'Сактоо'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
