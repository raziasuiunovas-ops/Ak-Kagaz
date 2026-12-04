import { useState, useEffect } from 'react';

interface S3ImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'eager' | 'lazy';
  onError?: (e: React.SyntheticEvent<HTMLImageElement>) => void;
}

/**
 * Component that handles S3 images with presigned URLs
 * If src is a Neon Storage URL, it will be displayed directly (may fail due to CORS)
 * If it fails, shows placeholder
 */
export function S3Image({ src, alt, className, loading = 'lazy', onError }: S3ImageProps) {
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [src]);

  const handleError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    setImageError(true);
    onError?.(e);
  };

  // If error, show placeholder
  if (imageError || !src) {
    return (
      <div
        className={className}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#f0f0f0',
          color: '#999',
          fontSize: '0.875rem',
        }}
      >
        {alt || 'Изображение недоступно'}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading={loading}
      onError={handleError}
      crossOrigin="anonymous"
    />
  );
}
