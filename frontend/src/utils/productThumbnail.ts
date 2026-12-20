import optimizedFiles from '@/config/optimizedProductImages.json';

const available = new Set(optimizedFiles);

// Keep the original image for product details and zoom. Cards use the small local copy.
export function productThumbnail(src: string): string {
  if (!src.startsWith('/products/') || !/\.png$/i.test(src)) return src;
  try {
    const filename = decodeURIComponent(src.slice('/products/'.length));
    return available.has(filename)
      ? `/products/optimized/${encodeURIComponent(filename.replace(/\.png$/i, '.webp'))}`
      : src;
  } catch {
    return src;
  }
}
