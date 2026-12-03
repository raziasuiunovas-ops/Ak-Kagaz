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

// Upload store info image
export function useUploadStoreInfoImage() {
  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('image', file);
      
      const response = await fetch(`${import.meta.env.VITE_API_URL || ''}/api/store-info/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token') || ''}`,
        },
        body: formData,
      });

      if (!response.ok) {
        // Пытаемся получить детали ошибки
        let errorMessage = 'Failed to upload image';
        try {
          const errorData = await response.json();
          errorMessage = errorData.message || errorData.error || errorMessage;
        } catch (e) {
          // Если не JSON, используем статус текст
          errorMessage = `${response.status}: ${response.statusText}`;
        }
        console.error('Upload error:', errorMessage);
        throw new Error(errorMessage);
      }

      const data = await response.json();
      console.log('Upload success:', data);
      return data;
    },
  });
}
