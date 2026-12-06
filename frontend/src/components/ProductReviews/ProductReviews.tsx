import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { ImagePlus, Star, Video, X } from 'lucide-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useLocale } from '@/contexts/LocaleContext';
import { isAuthenticated, useCreateProductReview, useCurrentUser, useProductReviews } from '@/hooks';
import { reviewsApi, type ReviewMediaType } from '@/services/reviews.api';
import styles from './ProductReviews.module.css';

const MAX_PHOTOS = 5;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_VIDEO_TYPES = new Set(['video/mp4', 'video/quicktime']);

interface ProductReviewsProps {
  productId: string;
  returnPath: string;
}

interface LocalMedia {
  file: File;
  previewUrl: string;
  mediaType: ReviewMediaType;
}

interface ReviewFormValues {
  rating: number;
  comment: string;
}

function readVideoDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';

    const cleanup = () => {
      URL.revokeObjectURL(url);
      video.removeAttribute('src');
    };

    video.addEventListener('loadedmetadata', () => {
      const duration = video.duration;
      cleanup();
      resolve(duration);
    }, { once: true });
    video.addEventListener('error', () => {
      cleanup();
      reject(new Error('Unable to read video duration'));
    }, { once: true });
    video.src = url;
  });
}

function formatReviewDate(value: string, locale: string): string {
  return new Date(value).toLocaleDateString(locale === 'ky' ? 'ky-KG' : 'ru-RU', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function ProductReviews({ productId, returnPath }: ProductReviewsProps) {
  const { t, locale } = useLocale();
  const hasToken = isAuthenticated();
  const { data: currentUser, isLoading: isUserLoading, isError: isUserError } = useCurrentUser();
  const reviewsQuery = useProductReviews(productId);
  const createReview = useCreateProductReview();
  const [isWriting, setIsWriting] = useState(false);
  const [photos, setPhotos] = useState<LocalMedia[]>([]);
  const [video, setVideo] = useState<LocalMedia | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const previewUrls = useRef(new Set<string>());

  const schema = useMemo(() => z.object({
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().min(10, t('reviews.helperText')).max(3000),
  }), [t]);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<ReviewFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { rating: 5, comment: '' },
  });

  const rating = watch('rating');
  const busy = isUploading || createReview.isPending;
  const reviews = reviewsQuery.data?.data ?? [];
  const stats = reviewsQuery.data?.stats;

  useEffect(() => () => {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrls.current.clear();
  }, []);

  const makeLocalMedia = (file: File, mediaType: ReviewMediaType): LocalMedia => {
    const previewUrl = URL.createObjectURL(file);
    previewUrls.current.add(previewUrl);
    return { file, previewUrl, mediaType };
  };

  const removeLocalMedia = (item: LocalMedia) => {
    URL.revokeObjectURL(item.previewUrl);
    previewUrls.current.delete(item.previewUrl);
    if (item.mediaType === 'IMAGE') {
      setPhotos((current) => current.filter((photo) => photo.previewUrl !== item.previewUrl));
    } else {
      setVideo((current) => current?.previewUrl === item.previewUrl ? null : current);
    }
  };

  const handlePhotoSelection = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = '';
    setMediaError(null);

    if (photos.length + selected.length > MAX_PHOTOS) {
      setMediaError(t('productReviews.photoCountError'));
      return;
    }
    if (selected.some((file) => !ALLOWED_IMAGE_TYPES.has(file.type))) {
      setMediaError(t('productReviews.photoTypeError'));
      return;
    }
    if (selected.some((file) => file.size > MAX_IMAGE_BYTES)) {
      setMediaError(t('productReviews.photoSizeError'));
      return;
    }

    const localPhotos = selected.map((file) => makeLocalMedia(file, 'IMAGE'));
    setPhotos((current) => [...current, ...localPhotos]);
  };

  const handleVideoSelection = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    setMediaError(null);
    if (!ALLOWED_VIDEO_TYPES.has(file.type)) {
      setMediaError(t('productReviews.videoTypeError'));
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setMediaError(t('productReviews.videoSizeError'));
      return;
    }

    try {
      const duration = await readVideoDuration(file);
      if (!Number.isFinite(duration)) {
        setMediaError(t('productReviews.videoReadError'));
        return;
      }
      if (duration > 60) {
        setMediaError(t('productReviews.videoDurationError'));
        return;
      }

      if (video) {
        URL.revokeObjectURL(video.previewUrl);
        previewUrls.current.delete(video.previewUrl);
      }
      setVideo(makeLocalMedia(file, 'VIDEO'));
    } catch {
      setMediaError(t('productReviews.videoReadError'));
    }
  };

  const clearSelectedMedia = () => {
    [...photos, ...(video ? [video] : [])].forEach((item) => {
      URL.revokeObjectURL(item.previewUrl);
      previewUrls.current.delete(item.previewUrl);
    });
    setPhotos([]);
    setVideo(null);
  };

  const submitReview = async (values: ReviewFormValues) => {
    setSubmitError(null);
    setSuccessMessage(null);
    const selectedMedia = [...photos, ...(video ? [video] : [])];
    const uploadedMedia: Array<{ key: string; type: ReviewMediaType }> = [];

    if (selectedMedia.length > 0) {
      setIsUploading(true);
      setUploadPercent(0);
      const totalBytes = selectedMedia.reduce((total, item) => total + item.file.size, 0);
      const progressByFile = selectedMedia.map(() => 0);

      try {
        for (const [index, item] of selectedMedia.entries()) {
          const uploaded = await reviewsApi.uploadProductReviewMedia(item.file, (loaded) => {
            progressByFile[index] = loaded;
            const completedBytes = progressByFile.reduce((sum, current) => sum + current, 0);
            setUploadPercent(Math.min(100, Math.round((completedBytes / totalBytes) * 100)));
          });
          progressByFile[index] = item.file.size;
          uploadedMedia.push(uploaded);
          const completedBytes = progressByFile.reduce((sum, current) => sum + current, 0);
          setUploadPercent(Math.min(100, Math.round((completedBytes / totalBytes) * 100)));
        }
      } catch {
        setSubmitError(t('productReviews.uploadError'));
        setIsUploading(false);
        return;
      }
      setIsUploading(false);
    }

    try {
      await createReview.mutateAsync({
        productId,
        review: { rating: values.rating, comment: values.comment, media: uploadedMedia },
      });
      clearSelectedMedia();
      reset({ rating: 5, comment: '' });
      setIsWriting(false);
      setSuccessMessage(t('productReviews.success'));
    } catch {
      setSubmitError(t('productReviews.submitError'));
    }
  };

  return (
    <section className={styles.section} aria-labelledby="product-reviews-title">
      <div className={styles.heading}>
        <div>
          <h2 id="product-reviews-title" className={styles.title}>{t('productReviews.title')}</h2>
          {stats && stats.count > 0 && (
            <div className={styles.summary}>
              <span className={styles.average}>{stats.averageRating.toFixed(1)}</span>
              <span className={styles.summaryStars} aria-label={`${stats.averageRating.toFixed(1)} / 5`}>
                {Array.from({ length: 5 }, (_, index) => (
                  <Star key={index} size={17} fill={index < Math.round(stats.averageRating) ? 'currentColor' : 'none'} />
                ))}
              </span>
              <span className={styles.reviewCount}>{stats.count} {t('product.reviews').toLowerCase()}</span>
            </div>
          )}
        </div>
        {hasToken && currentUser && !isUserError && (
          <button
            className={styles.writeButton}
            type="button"
            onClick={() => {
              setSuccessMessage(null);
              setIsWriting((current) => !current);
            }}
            disabled={busy}
          >
            {isWriting ? t('common.cancel') : t('productReviews.write')}
          </button>
        )}
      </div>

      {successMessage && <p className={styles.successMessage} role="status">{successMessage}</p>}

      {!hasToken && (
        <div className={styles.authNotice}>
          <p>{t('productReviews.signInRequired')}</p>
          <Link to="/auth?tab=login" state={{ from: returnPath }} className={styles.authLink}>
            {t('productReviews.signInAction')}
          </Link>
        </div>
      )}
      {hasToken && isUserLoading && <p className={styles.muted} role="status">{t('productReviews.loading')}</p>}
      {hasToken && isUserError && (
        <div className={styles.authNotice}>
          <p>{t('productReviews.signInRequired')}</p>
          <Link to="/auth?tab=login" state={{ from: returnPath }} className={styles.authLink}>
            {t('productReviews.signInAction')}
          </Link>
        </div>
      )}

      {isWriting && hasToken && currentUser && (
        <form className={styles.form} onSubmit={handleSubmit(submitReview)}>
          <fieldset className={styles.ratingField} disabled={busy}>
            <legend className={styles.fieldLabel}>{t('reviews.rating')}</legend>
            <div className={styles.ratingChoices}>
              {Array.from({ length: 5 }, (_, index) => {
                const value = index + 1;
                return (
                  <button
                    key={value}
                    className={styles.ratingButton}
                    type="button"
                    aria-label={`${value} / 5`}
                    aria-pressed={rating === value}
                    onClick={() => setValue('rating', value, { shouldValidate: true, shouldDirty: true })}
                  >
                    <Star className={rating >= value ? styles.starActive : styles.star} fill={rating >= value ? 'currentColor' : 'none'} />
                  </button>
                );
              })}
            </div>
          </fieldset>

          <label className={styles.fieldLabel} htmlFor="product-review-comment">{t('reviews.comment')}</label>
          <textarea
            id="product-review-comment"
            className={styles.commentInput}
            rows={5}
            maxLength={3000}
            placeholder={t('reviews.commentPlaceholder')}
            disabled={busy}
            {...register('comment')}
          />
          <div className={styles.fieldHintRow}>
            <span>{errors.comment?.message || t('reviews.helperText')}</span>
            <span>{watch('comment').length}/3000</span>
          </div>

          <div className={styles.attachmentSection}>
            <div className={styles.attachmentHeading}>
              <h3>{t('productReviews.photos')}</h3>
              <span>{photos.length}/{MAX_PHOTOS}</span>
            </div>
            <p className={styles.muted}>{t('productReviews.photosHelp')}</p>
            <input
              ref={photoInputRef}
              className={styles.hiddenInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={handlePhotoSelection}
              disabled={busy || photos.length >= MAX_PHOTOS}
            />
            <button
              className={styles.fileButton}
              type="button"
              onClick={() => photoInputRef.current?.click()}
              disabled={busy || photos.length >= MAX_PHOTOS}
            >
              <ImagePlus size={18} /> {t('productReviews.addPhotos')}
            </button>

            {(photos.length > 0 || video) && (
              <div className={styles.previewGrid}>
                {photos.map((photo) => (
                  <div className={styles.preview} key={photo.previewUrl}>
                    <img src={photo.previewUrl} alt={photo.file.name} />
                    <button type="button" aria-label={t('productReviews.removeMedia')} onClick={() => removeLocalMedia(photo)} disabled={busy}>
                      <X size={16} />
                    </button>
                  </div>
                ))}
                {video && (
                  <div className={`${styles.preview} ${styles.videoPreview}`} key={video.previewUrl}>
                    <video src={video.previewUrl} controls preload="metadata" />
                    <button type="button" aria-label={t('productReviews.removeMedia')} onClick={() => removeLocalMedia(video)} disabled={busy}>
                      <X size={16} />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className={styles.attachmentSection}>
            <div className={styles.attachmentHeading}>
              <h3>{t('productReviews.video')}</h3>
              <span>{video ? '1/1' : '0/1'}</span>
            </div>
            <p className={styles.muted}>{t('productReviews.videoHelp')}</p>
            <input
              ref={videoInputRef}
              className={styles.hiddenInput}
              type="file"
              accept="video/mp4,video/quicktime"
              onChange={(event) => void handleVideoSelection(event)}
              disabled={busy}
            />
            <button className={styles.fileButton} type="button" onClick={() => videoInputRef.current?.click()} disabled={busy}>
              <Video size={18} /> {video ? t('productReviews.changeVideo') : t('productReviews.addVideo')}
            </button>
          </div>

          {mediaError && <p className={styles.errorMessage} role="alert">{mediaError}</p>}
          {submitError && <p className={styles.errorMessage} role="alert">{submitError}</p>}
          {isUploading && (
            <div className={styles.uploadProgress} role="status" aria-live="polite">
              <span>{t('productReviews.uploading')} — {uploadPercent}%</span>
              <progress max={100} value={uploadPercent} />
            </div>
          )}

          <div className={styles.formActions}>
            <button className={styles.cancelButton} type="button" onClick={() => setIsWriting(false)} disabled={busy}>
              {t('common.cancel')}
            </button>
            <button className={styles.submitButton} type="submit" disabled={busy}>
              {busy ? t('reviews.submitting') : t('reviews.submit')}
            </button>
          </div>
        </form>
      )}

      {reviewsQuery.isLoading && <p className={styles.muted} role="status">{t('productReviews.loading')}</p>}
      {reviewsQuery.isError && <p className={styles.errorMessage} role="alert">{t('productReviews.loadError')}</p>}
      {!reviewsQuery.isLoading && !reviewsQuery.isError && reviews.length === 0 && (
        <p className={styles.emptyState}>{t('productReviews.empty')}</p>
      )}

      {reviews.length > 0 && (
        <div className={styles.reviewList}>
          {reviews.map((review) => (
            <article className={styles.reviewCard} key={review.id}>
              <header className={styles.reviewHeader}>
                <div>
                  <h3 className={styles.authorName}>{review.authorName}</h3>
                  <time className={styles.reviewDate} dateTime={review.createdAt}>
                    {formatReviewDate(review.createdAt, locale)}
                  </time>
                </div>
                <div className={styles.reviewStars} aria-label={`${review.rating} / 5`}>
                  {Array.from({ length: 5 }, (_, index) => (
                    <Star key={index} size={17} fill={index < review.rating ? 'currentColor' : 'none'} />
                  ))}
                </div>
              </header>
              {review.title && <h4 className={styles.reviewTitle}>{review.title}</h4>}
              {review.comment && <p className={styles.reviewComment}>{review.comment}</p>}
              {!!review.images?.length && (
                <div className={styles.reviewMedia}>
                  {review.images.map((item) => item.mediaType === 'VIDEO' ? (
                    <video key={item.id} src={item.url} controls preload="metadata" />
                  ) : (
                    <a key={item.id} href={item.url} target="_blank" rel="noreferrer" aria-label={item.altText || t('productReviews.photos')}>
                      <img src={item.url} alt={item.altText || review.authorName} loading="lazy" />
                    </a>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
