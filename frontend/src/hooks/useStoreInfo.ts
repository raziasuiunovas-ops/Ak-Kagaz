import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient as api } from '@/services/api';
import type { StoreInfo, CreateStoreInfoDto, UpdateStoreInfoDto } from '@/types/store-info';

// Fetch all store info
export function useStoreInfo() {
  return useQuery<StoreInfo[]>({
    queryKey: ['store-info'],
    queryFn: async () => {
      return await api.get<StoreInfo[]>('/store-info');
    },
  });
}

// Fetch store info by key
export function useStoreInfoByKey(key: string) {
  return useQuery<StoreInfo | null>({
    queryKey: ['store-info', key],
    queryFn: async () => {
      try {
        return await api.get<StoreInfo>(`/store-info/key/${key}`);
      } catch (error) {
        // Если запись не найдена, возвращаем null вместо ошибки
        console.warn(`Store info with key "${key}" not found`, error);
        return null;
      }
    },
    enabled: !!key,
    retry: 1, // Попытаться только один раз
    staleTime: 1000 * 60 * 5, // Кешировать на 5 минут
  });
}

// Fetch store info by ID
export function useStoreInfoById(id: string) {
  return useQuery<StoreInfo>({
    queryKey: ['store-info', id],
    queryFn: async () => {
      return await api.get<StoreInfo>(`/store-info/${id}`);
    },
    enabled: !!id,
  });
}

// Create store info
export function useCreateStoreInfo() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateStoreInfoDto) => {
      return await api.post<StoreInfo>('/store-info', data);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['store-info'] });
    },
  });
}

// Update store info
export function useUpdateStoreInfo(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: UpdateStoreInfoDto) => {
      return await api.patch<StoreInfo>(`/store-info/${id}`, data);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['store-info'] });
      void queryClient.invalidateQueries({ queryKey: ['store-info', id] });
    },
  });
}

// Delete store info
export function useDeleteStoreInfo() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      return await api.delete<void>(`/store-info/${id}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['store-info'] });
    },
  });
}

// Upload store info image with presigned URL (direct to S3)
export function useUploadStoreInfoImage() {
  return useMutation({
    mutationFn: async (file: File) => {
      // Step 1: Get presigned URL from backend
      const { uploadUrl, fileUrl, key } = await api.post<{ uploadUrl: string; fileUrl: string; key: string }>(
        '/store-info/get-upload-url',
        {
          filename: file.name,
          contentType: file.type,
        }
      );

      console.log('Got presigned URL, uploading directly to S3...');

      // Step 2: Upload file directly to S3 using presigned URL
      const uploadResponse = await fetch(uploadUrl, {
        method: 'PUT',
        body: file,
        headers: {
          'Content-Type': file.type,
        },
      });

      if (!uploadResponse.ok) {
        throw new Error(`Upload failed: ${uploadResponse.statusText}`);
      }

      console.log('Upload success:', fileUrl);

      // Extract filename from key for proxy URL
      const filename = key.split('/').pop();
      const proxyUrl = `/api/store-info/image/${filename}`;

      return { imageUrl: proxyUrl, filename: file.name };
    },
  });
}
