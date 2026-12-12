import { useRef, useState, type ChangeEvent } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Plus, Trash2 } from 'lucide-react';
import { Select } from '@/components/Select';
import { uploadProductImage } from '@/services/product-media.api';
import styles from './ProductMediaEditor.module.css';

export interface ProductImageDraft {
  url: string;
  altText?: string;
}

export interface ProductVariantDraft {
  id?: string;
  name: string;
  nameRu?: string;
  nameKy?: string;
  sku: string;
  imageUrl?: string;
  isActive: boolean;
  sortOrder: number;
}

interface ProductMediaEditorProps {
  mainImage: string;
  images: ProductImageDraft[];
  variants: ProductVariantDraft[];
  productName: string;
  productSku: string;
  onMainImageChange: (url: string) => void;
  onImagesChange: (images: ProductImageDraft[]) => void;
  onVariantsChange: (variants: ProductVariantDraft[]) => void;
  onUploadingChange: (uploading: boolean) => void;
}

const MAX_PRODUCT_PHOTOS = 12;

export function ProductMediaEditor({
  mainImage,
  images,
  variants,
  productName,
  productSku,
  onMainImageChange,
  onImagesChange,
  onVariantsChange,
  onUploadingChange,
}: ProductMediaEditorProps) {
  const mainInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const currentPhotoCount = (mainImage ? 1 : 0) + images.length;
  const remainingPhotoSlots = Math.max(0, MAX_PRODUCT_PHOTOS - Math.max(1, currentPhotoCount));

  const uploadMain = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setErrorMessage('');
    if (mainImage && currentPhotoCount >= MAX_PRODUCT_PHOTOS &&
        variants.some((variant) => variant.imageUrl === mainImage) &&
        !images.some((image) => image.url === mainImage)) {
      setErrorMessage('Главное фото используется вариантом. Сначала выберите для этого варианта другое фото, чтобы не превысить лимит в 12.');
      return;
    }
    setUploading(true);
    onUploadingChange(true);
    try {
      const url = await uploadProductImage(file);
      const oldMainImage = mainImage;
      onMainImageChange(url);
      if (oldMainImage && variants.some((variant) => variant.imageUrl === oldMainImage) && !images.some((image) => image.url === oldMainImage)) {
        onImagesChange([...images, { url: oldMainImage, altText: productName }]);
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Не удалось загрузить фото.');
    } finally {
      setUploading(false);
      onUploadingChange(false);
    }
  };

  const uploadGallery = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!files.length) return;

    setErrorMessage('');
    if (files.length > remainingPhotoSlots) {
      setErrorMessage(`Можно добавить ещё ${remainingPhotoSlots} фото. Максимум — ${MAX_PRODUCT_PHOTOS} вместе с главным.`);
      return;
    }

    setUploading(true);
    onUploadingChange(true);
    const uploaded: ProductImageDraft[] = [];
    try {
      for (const file of files) {
        const url = await uploadProductImage(file);
        if (url !== mainImage && !images.some((image) => image.url === url) && !uploaded.some((image) => image.url === url)) {
          uploaded.push({ url, altText: productName });
        }
      }
      if (uploaded.length) onImagesChange([...images, ...uploaded]);
    } catch (error) {
      if (uploaded.length) onImagesChange([...images, ...uploaded]);
      setErrorMessage(error instanceof Error ? error.message : 'Не удалось загрузить фото.');
    } finally {
      setUploading(false);
      onUploadingChange(false);
    }
  };

  const makeMainImage = (index: number) => {
    const selected = images[index];
    if (!selected) return;
    const nextImages = images.filter((_, imageIndex) => imageIndex !== index);
    if (mainImage && !nextImages.some((image) => image.url === mainImage)) {
      nextImages.unshift({ url: mainImage, altText: productName });
    }
    onMainImageChange(selected.url);
    onImagesChange(nextImages);
  };

  const removeImage = (index: number) => {
    const removed = images[index];
    if (!removed) return;
    onImagesChange(images.filter((_, imageIndex) => imageIndex !== index));
    onVariantsChange(variants.map((variant) =>
      variant.imageUrl === removed.url ? { ...variant, imageUrl: mainImage || undefined } : variant,
    ));
  };

  const moveImage = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= images.length) return;
    const reordered = [...images];
    [reordered[index], reordered[targetIndex]] = [reordered[targetIndex]!, reordered[index]!];
    onImagesChange(reordered);
  };

  const addVariant = () => {
    let number = variants.length + 1;
    let sku = `${productSku.trim().toUpperCase() || 'PRODUCT'}-VAR-${String(number).padStart(2, '0')}`;
    const existingSkus = new Set(variants.map((variant) => variant.sku.toUpperCase()));
    while (existingSkus.has(sku)) {
      number += 1;
      sku = `${productSku.trim().toUpperCase() || 'PRODUCT'}-VAR-${String(number).padStart(2, '0')}`;
    }
    onVariantsChange([...variants, {
      name: '',
      nameRu: '',
      nameKy: '',
      sku,
      isActive: true,
      sortOrder: variants.length,
    }]);
  };

  const updateVariant = (index: number, patch: Partial<ProductVariantDraft>) => {
    onVariantsChange(variants.map((variant, variantIndex) =>
      variantIndex === index ? { ...variant, ...patch } : variant,
    ));
  };

  const removeVariant = (index: number) => {
    onVariantsChange(variants.filter((_, variantIndex) => variantIndex !== index)
      .map((variant, sortOrder) => ({ ...variant, sortOrder })));
  };

  const moveVariant = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= variants.length) return;
    const reordered = [...variants];
    [reordered[index], reordered[targetIndex]] = [reordered[targetIndex]!, reordered[index]!];
    onVariantsChange(reordered.map((variant, sortOrder) => ({ ...variant, sortOrder })));
  };

  const availableVariantImages = Array.from(new Set([
    mainImage,
    ...images.map((image) => image.url),
    ...variants.map((variant) => variant.imageUrl ?? ''),
  ].filter(Boolean)));
  const getVariantImageLabel = (url: string, index: number) => {
    if (url === mainImage) return 'Главное фото';
    const galleryIndex = images.findIndex((image) => image.url === url);
    return galleryIndex >= 0 ? `Фото ${galleryIndex + 2}` : `Фото варианта ${index + 1}`;
  };

  return (
    <>
      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <div>
            <h2 className={styles.sectionTitle}>Фотографии товара</h2>
            <p className={styles.hint}>До {MAX_PRODUCT_PHOTOS} фото вместе с главным. Фото вариантов выбираются из этой галереи.</p>
          </div>
          <span className={styles.photoCount}>{currentPhotoCount} / {MAX_PRODUCT_PHOTOS}</span>
        </div>

        <div className={styles.photoGrid}>
          <div className={`${styles.photoCard} ${styles.mainPhotoCard}`}>
            {mainImage ? (
              <img className={styles.photoPreview} src={mainImage} alt={productName || 'Главное фото товара'} />
            ) : (
              <button className={styles.mainUploadButton} type="button" onClick={() => mainInputRef.current?.click()} disabled={uploading}>
                <ImagePlus aria-hidden="true" />
                <span>{uploading ? 'Загрузка…' : 'Добавить главное фото'}</span>
              </button>
            )}
            {mainImage && (
              <div className={styles.photoActions}>
                <span className={styles.mainPhotoLabel}>Главное фото</span>
                <button className={styles.iconButton} type="button" onClick={() => mainInputRef.current?.click()} disabled={uploading} aria-label="Заменить главное фото">
                  Заменить
                </button>
              </div>
            )}
            <input ref={mainInputRef} className={styles.hiddenInput} type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(event) => void uploadMain(event)} />
          </div>

          {images.map((image, index) => (
            <div className={styles.photoCard} key={`${image.url}-${index}`}>
              <img className={styles.photoPreview} src={image.url} alt={image.altText || productName || `Фото товара ${index + 2}`} />
              <div className={styles.photoActions}>
                <button className={styles.iconButton} type="button" onClick={() => makeMainImage(index)} disabled={uploading} aria-label={`Сделать фото ${index + 2} главным`}>
                  Сделать главным
                </button>
                <div className={styles.iconActions}>
                  <button className={styles.smallIconButton} type="button" onClick={() => moveImage(index, -1)} disabled={uploading || index === 0} aria-label="Переместить фото раньше"><ArrowUp size={17} /></button>
                  <button className={styles.smallIconButton} type="button" onClick={() => moveImage(index, 1)} disabled={uploading || index === images.length - 1} aria-label="Переместить фото позже"><ArrowDown size={17} /></button>
                  <button className={`${styles.smallIconButton} ${styles.deleteButton}`} type="button" onClick={() => removeImage(index)} disabled={uploading} aria-label="Удалить фото"><Trash2 size={17} /></button>
                </div>
              </div>
            </div>
          ))}

          {remainingPhotoSlots > 0 && (
            <button className={styles.addPhotoButton} type="button" onClick={() => galleryInputRef.current?.click()} disabled={uploading}>
              <ImagePlus aria-hidden="true" />
              <span>{uploading ? 'Загрузка…' : 'Добавить фото'}</span>
              <small>Можно выбрать несколько</small>
            </button>
          )}
          <input ref={galleryInputRef} className={styles.hiddenInput} type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" onChange={(event) => void uploadGallery(event)} />
        </div>
        {errorMessage && <p className={styles.error} role="alert">{errorMessage}</p>}
        {currentPhotoCount >= MAX_PRODUCT_PHOTOS && <p className={styles.hint}>Достигнут лимит в 12 фото. Удалите одно, чтобы добавить другое.</p>}
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <div>
            <h2 className={styles.sectionTitle}>Варианты товара</h2>
            <p className={styles.hint}>Например, цвета или размеры. Для каждого варианта можно выбрать фото из галереи.</p>
          </div>
          <button className={styles.addVariantButton} type="button" onClick={addVariant} disabled={uploading}><Plus size={18} /> Добавить вариант</button>
        </div>

        {variants.length === 0 ? (
          <div className={styles.emptyVariants}>Вариантов пока нет. Добавьте цвет или размер, если они нужны для товара.</div>
        ) : (
          <div className={styles.variantList}>
            {variants.map((variant, index) => (
              <div className={`${styles.variantCard} ${!variant.isActive ? styles.inactiveVariant : ''}`} key={variant.id ?? `new-${index}`}>
                <div className={styles.variantHeading}>
                  <strong>Вариант {index + 1}</strong>
                  <div className={styles.iconActions}>
                    <button className={styles.smallIconButton} type="button" onClick={() => moveVariant(index, -1)} disabled={uploading || index === 0} aria-label="Переместить вариант раньше"><ArrowUp size={17} /></button>
                    <button className={styles.smallIconButton} type="button" onClick={() => moveVariant(index, 1)} disabled={uploading || index === variants.length - 1} aria-label="Переместить вариант позже"><ArrowDown size={17} /></button>
                    <button className={`${styles.smallIconButton} ${styles.deleteButton}`} type="button" onClick={() => removeVariant(index)} disabled={uploading} aria-label="Удалить вариант"><Trash2 size={17} /></button>
                  </div>
                </div>
                <div className={styles.variantFields}>
                  <label className={styles.field}>
                    <span>Название (русский)</span>
                    <input required maxLength={100} disabled={uploading} value={variant.nameRu ?? variant.name} onChange={(event) => updateVariant(index, { name: event.target.value, nameRu: event.target.value })} placeholder="Например, Синий" />
                  </label>
                  <label className={styles.field}>
                    <span>Название (кыргызский)</span>
                    <input maxLength={100} disabled={uploading} value={variant.nameKy ?? ''} onChange={(event) => updateVariant(index, { nameKy: event.target.value })} placeholder="Мисалы, Көк" />
                  </label>
                  <label className={styles.field}>
                    <span>Артикул варианта (SKU)</span>
                    <input required maxLength={50} pattern="[A-Z0-9_-]+" disabled={uploading} value={variant.sku} onChange={(event) => updateVariant(index, { sku: event.target.value.toUpperCase() })} placeholder="PRODUCT-VAR-01" />
                  </label>
                  <div className={styles.field}>
                    <span>Фото варианта</span>
                    <Select
                      disabled={uploading}
                      ariaLabel={`Фото варианта ${index + 1}`}
                      value={variant.imageUrl ?? ''}
                      onChange={(value) => updateVariant(index, { imageUrl: value || undefined })}
                      options={[
                        { value: '', label: 'Использовать главное фото' },
                        ...availableVariantImages.map((url, imageIndex) => ({ value: url, label: getVariantImageLabel(url, imageIndex) })),
                      ]}
                    />
                  </div>
                </div>
                <label className={styles.activeToggle}>
                  <input type="checkbox" disabled={uploading} checked={variant.isActive} onChange={(event) => updateVariant(index, { isActive: event.target.checked })} />
                  <span>Показывать на странице товара</span>
                </label>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
