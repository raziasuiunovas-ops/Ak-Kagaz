import { useState, FormEvent } from 'react';
import { X, Camera } from 'lucide-react';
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
  const [previewUrl, setPreviewUrl] = useState<string | null>(currentAvatarUrl || null);
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handlePresetSelect = (presetUrl: string) => {
    setSelectedPreset(presetUrl);
    setPreviewUrl(presetUrl);
    setError(null);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    
    if (!selectedPreset) {
      setError(
        locale === 'ru'
          ? 'Выберите готовый аватар'
          : 'Даяр аватар тандаңыз'
      );
      return;
    }

    setIsUploading(true);
    setError(null);

    try {
      await onSave({ type: 'preset', value: selectedPreset });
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
    setPreviewUrl(currentAvatarUrl || null);
    setSelectedPreset(null);
    setError(null);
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
    locale === 'ru' ? 'Выберите аватар' : 'Аватар тандаңыз';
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
            {/* Presets Grid */}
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
              disabled={isUploading || !selectedPreset}
            >
              {isUploading ? savingLabel : saveLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
