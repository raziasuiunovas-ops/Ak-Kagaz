import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/services/api';
import type { Bundle } from '@/types';
import { getSessionId, isAuthenticated } from '@/utils/session';

interface UseBundlesParams {
  enabled?: boolean;
  locale?: string;
  type?: string;
  isActive?: boolean;
}

export function useBundles(params: UseBundlesParams = {}) {
  const { locale = 'ru', type, isActive } = params;

  return useQuery<Bundle[]>({
    enabled: params.enabled ?? true,
    queryKey: ['bundles', { locale, type, isActive }],
    queryFn: async () => {
      const response = await apiClient.getPublic<{ data: Bundle[]; meta: { total: number } }>('/bundles', {
        params: {
          locale,
          ...(type && { type }),
          ...(isActive !== undefined && { isActive }),
        },
      });
      return response.data;
    },
  });
}

export function useBundle(id: string, locale: string = 'ru') {
  return useQuery<Bundle>({
    queryKey: ['bundle', id, locale],
    queryFn: () =>
      apiClient.get<Bundle>(`/bundles/id/${id}`, {
        params: { locale },
      }),
    enabled: !!id,
  });
}

export function useBundleBySlug(slug: string, locale: string = 'ru') {
  return useQuery<Bundle>({
    queryKey: ['bundle', 'slug', slug, locale],
    queryFn: () =>
      apiClient.get<Bundle>(`/bundles/slug/${slug}`, {
        params: { locale },
      }),
    enabled: !!slug,
  });
}

export function useAddBundleToCart() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { bundleId: string; customQuantities?: Record<string, number> }) => {
      const { bundleId, customQuantities } = data;
      
      const body = {
        bundleId,
        customQuantities,
      };
      return isAuthenticated()
        ? apiClient.post('/cart/bundle', body)
        : apiClient.post(`/cart/session/${getSessionId()}/bundle`, body);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
    },
  });
}
