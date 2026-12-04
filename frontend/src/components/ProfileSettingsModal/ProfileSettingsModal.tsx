import { useState, useRef, useCallback, FormEvent, lazy, Suspense } from 'react';
import { X, Image as ImageIcon, Check } from 'lucide-react';
import type { Area } from 'react-easy-crop';
import { useLocale } from '@/contexts/LocaleContext';
import styles from './ProfileSettingsModal.module.css';

// Lazy load Cropper to avoid bundling issues
const Cropper = lazy(() => import('react-easy-crop').then(module => ({ default: module.default })));

interface ProfileSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentAvatarUrl?: string | null;
  onSave: (avatarData: { type: 'upload' | 'preset'; value: string }) => Promise<void>;
}

interface CropArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Готовые аватары АК КАГАЗ
const PRESET_AVATARS = [
  { url: '/avatars/reader.svg', name: 'reader' },
  { url: '/avatars/book-lover.svg', name: 'bookLover' },
  { url: '/avatars/creative.svg', name: 'creative' },
  { url: '/avatars/student.svg', name: 'student' },
  { url: '/avatars/book-world.svg', name: 'bookWorld' },
  { url: '/avatars/floral.svg', name: 'floral' },
];

const createImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener('load', () => resolve(image));
    image.addEventListener('error', (error) => reject(error));
    image.src = url;
  });

async function getCroppedImg(imageSrc: string, pixelCrop: CropArea): Promise<string> {
  const image = await createImage(imageSrc);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('No 2d context');
  }

  canvas.width = pixelCrop.width;
  canvas.height = pixelCrop.height;

  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    pixelCrop.width,
    pixelCrop.height
  );

  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        resolve('');
        return;
      }
      const reader = new FileReader();
      reader.readAsDataURL(blob);
      reader.onloadend = () => {
        resolve(reader.result as string);
      };
    }, 'image/jpeg');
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
  const [croppedImage, setCroppedImage] = useState<string | null>(null);
  const [isCropping, setIsCropping] = useState(false);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<CropArea | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const onCropComplete = useCallback((_: Area, croppedAreaPixels: CropArea) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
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

    const reader = new FileReader();
    reader.onloadend = () => {
      setUploadedImage(reader.result as string);
      setIsCropping(true);
    };
    reader.readAsDataURL(file);
  };

  const handleCropConfirm = async () => {
    if (!uploadedImage || !croppedAreaPixels) return;

    try {
      const cropped = await getCroppedImg(uploadedImage, croppedAreaPixels);
      setCroppedImage(cropped);
      setIsCropping(false);
    } catch (e) {
      setError(
        locale === 'ru'
          ? 'Ошибка при обработке изображения'
          : 'Сүрөттү иштетүүдө ката'
      );
    }
  };

  const handleCropCancel = () => {
    setUploadedImage(null);
    setIsCropping(false);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handlePresetSelect = (presetUrl: string) => {
    setSelectedPreset(presetUrl);
    setCroppedImage(null);
    setUploadedImage(null);
    setError(null);
  };

  const handleRemovePhoto = () => {
    setCroppedImage(null);
    setUploadedImage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    
    if (!selectedPreset && !croppedImage) {
      setError(
        locale === 'ru'
          ? 'Выберите аватар или загрузите фотографию'
          : 'Аватар тандаңыз же сүрөттү жүктөңүз'
      );
      return;
    }

    setIsUploading(true);
    setError(null);

    try {
      const value = croppedImage || selectedPreset!;
      const type = croppedImage ? 'upload' : 'preset';
      await onSave({ type, value });
      handleClose();
    } catch (err) {
      setError(
        locale === 'ru'
          ? 'Не удалось сохранить аватар. Попробуйте снова.'
          : 'Аватарды сактоо мүмкүн болгон жок. Кайра аракет кылыңыз.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleClose = () => {
    setSelectedPreset(null);
    setCroppedImage(null);
    setUploadedImage(null);
    setIsCropping(false);
    setError(null);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onClose();
  };

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget && !isCropping) {
      handleClose();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && !isCropping) {
      handleClose();
    }
  };

  const t = {
    title: locale === 'ru' ? 'Выберите аватар' : 'Аватар тандаңыз',
    description: locale === 'ru' 
      ? 'Загрузите своё фото или выберите готовый аватар' 
      : 'Өз сүрөтүңүздү жүктөңүз же даяр аватар тандаңыз',
    uploadTitle: locale === 'ru' ? 'Загрузить фотографию' : 'Сүрөт жүктөө',
    uploadHint: locale === 'ru' 
      ? 'JPG, PNG или WEBP. Максимум 5 МБ' 
      : 'JPG, PNG же WEBP. Максималдуу 5 МБ',
    chooseFile: locale === 'ru' ? 'Выбрать файл' : 'Файл тандоо',
    orChoosePreset: locale === 'ru' 
      ? 'Или выберите готовый аватар' 
      : 'Же даяр аватарлардын бирин тандаңыз',
    cropTitle: locale === 'ru' ? 'Настройте фотографию' : 'Сүрөттү жөндөө',
    cropHint: locale === 'ru' 
      ? 'Переместите и масштабируйте изображение' 
      : 'Сүрөттү жылдырыңыз жана масштабдаңыз',
    confirmCrop: locale === 'ru' ? 'Готово' : 'Даяр',
    cancelCrop: locale === 'ru' ? 'Отмена' : 'Жокко чыгаруу',
    removePhoto: locale === 'ru' ? 'Удалить фотографию' : 'Сүрөттү өчүрүү',
    close: locale === 'ru' ? 'Закрыть' : 'Жабуу',
    save: locale === 'ru' ? 'Сохранить' : 'Сактоо',
    saving: locale === 'ru' ? 'Сохранение...' : 'Сакталууда...',
  };

  return (
    <div
      className={styles.backdrop}
      onClick={handleBackdropClick}
      onKeyDown={handleKeyDown}
      role="dialog"
      aria-modal="true"
    >
      <div className={styles.modal}>
        {!isCropping ? (
          <>
            {/* Header */}
            <div className={styles.header}>
              <div>
                <h2 className={styles.title}>{t.title}</h2>
                <p className={styles.description}>{t.description}</p>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={handleClose}
                aria-label={t.close}
              >
                <X className={styles.closeIcon} />
              </button>
            </div>

            {/* Content */}
            <form onSubmit={handleSave} className={styles.content}>
              {/* Upload Section */}
              <div className={styles.uploadSection}>
                <h3 className={styles.sectionTitle}>{t.uploadTitle}</h3>
                
                {croppedImage ? (
                  <div className={styles.uploadedPreview}>
                    <img src={croppedImage} alt="Preview" className={styles.uploadedImage} />
                    <button
                      type="button"
                      className={styles.removeBtn}
                      onClick={handleRemovePhoto}
                    >
                      {t.removePhoto}
                    </button>
                  </div>
                ) : (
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
                      <div className={styles.uploadIcon}>
                        <ImageIcon />
                      </div>
                      <span className={styles.uploadText}>{t.chooseFile}</span>
                      <span className={styles.uploadHint}>{t.uploadHint}</span>
                    </label>
                  </div>
                )}
              </div>

              {/* Divider */}
              <div className={styles.divider}>
                <span className={styles.dividerText}>{t.orChoosePreset}</span>
              </div>

              {/* Presets Grid */}
              <div className={styles.presetsSection}>
                <div className={styles.presetsGrid}>
                  {PRESET_AVATARS.map((avatar) => (
                    <button
                      key={avatar.name}
                      type="button"
                      className={`${styles.presetAvatar} ${
                        selectedPreset === avatar.url ? styles.presetAvatarActive : ''
                      }`}
                      onClick={() => handlePresetSelect(avatar.url)}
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

              {/* Error Message */}
              {error && <div className={styles.error}>{error}</div>}

              {/* Footer */}
              <div className={styles.footer}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={handleClose}
                  disabled={isUploading}
                >
                  {t.close}
                </button>
                <button
                  type="submit"
                  className={styles.saveBtn}
                  disabled={isUploading || (!selectedPreset && !croppedImage)}
                >
                  {isUploading ? t.saving : t.save}
                </button>
              </div>
            </form>
          </>
        ) : (
          <>
            {/* Cropping Mode */}
            <div className={styles.cropHeader}>
              <h2 className={styles.cropTitle}>{t.cropTitle}</h2>
              <p className={styles.cropHint}>{t.cropHint}</p>
            </div>

            <div className={styles.cropContainer}>
              <Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center' }}>Загрузка...</div>}>
                <Cropper
                  image={uploadedImage!}
                  crop={crop}
                  zoom={zoom}
                  aspect={1}
                  onCropChange={setCrop}
                  onZoomChange={setZoom}
                  onCropComplete={onCropComplete}
                  cropShape="round"
                  showGrid={false}
                />
              </Suspense>
            </div>

            <div className={styles.cropControls}>
              <label className={styles.zoomLabel}>
                <span>{locale === 'ru' ? 'Масштаб' : 'Масштаб'}</span>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.1}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className={styles.zoomSlider}
                />
              </label>
            </div>

            <div className={styles.cropFooter}>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={handleCropCancel}
              >
                {t.cancelCrop}
              </button>
              <button
                type="button"
                className={styles.confirmBtn}
                onClick={handleCropConfirm}
              >
                {t.confirmCrop}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
