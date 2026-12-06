import { apiClient } from './api';

const MAX_PRODUCT_IMAGE_SIZE = 5 * 1024 * 1024;
const PRODUCT_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

export async function uploadProductImage(file: File): Promise<string> {
  if (!PRODUCT_IMAGE_TYPES.has(file.type)) {
    throw new Error('Выберите фото в формате JPG, PNG, WebP или AVIF.');
  }
  if (file.size > MAX_PRODUCT_IMAGE_SIZE) {
    throw new Error('Размер одного фото не должен превышать 5 МБ.');
  }

  const upload = await apiClient.post<{ uploadUrl: string; fileUrl: string }>(
    '/products/admin/upload-url',
    { filename: file.name, contentType: file.type, size: file.size },
  );
  const response = await fetch(upload.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file,
  });

  if (!response.ok) {
    throw new Error('Не удалось загрузить фото. Попробуйте ещё раз.');
  }

  return upload.fileUrl;
}
