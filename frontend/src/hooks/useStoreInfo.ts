import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { StoreInfo, CreateStoreInfoDto, UpdateStoreInfoDto } from '@/types/store-info';

// Fetch all store info
export function useStoreInfo() {
  return useQuery<StoreInfo[]>({
    queryKey: ['store-info'],
    queryFn: async () => {
      const response = await api.get('/store-info');
      return response.data;
    },
  });
}

// Fetch store info by key
export function useStoreInfoByKey(key: string) {
  return useQuery<StoreInfo>({
    queryKey: ['store-info', key],
    queryFn: async () => {
      const response = await api.get(`/store-info/key/${key}`);
      return response.data;
    },
    enabled: !!key,
  });
}

// Fetch store info by ID
export function useStoreInfoById(id: string) {
  return useQuery<StoreInfo>({
    queryKey: ['store-info', id],
    queryFn: async () => {
      const response = await api.get(`/store-info/${id}`);
      return response.data;
    },
    enabled: !!id,
  });
}

// Create store info
export function useCreateStoreInfo() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateStoreInfoDto) => {
      const response = await api.post('/store-info', data);
      return response.data;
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
      const response = await api.patch(`/store-info/${id}`, data);
      return response.data;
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
      const response = await api.delete(`/store-info/${id}`);
      return response.data;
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
      const response = await api.post('/store-info/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return response.data;
    },
  });
}
