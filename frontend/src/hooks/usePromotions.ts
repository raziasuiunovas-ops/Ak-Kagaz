import { useState, useEffect } from 'react';
import { ProductPromotion } from '../types/promotion';

// Use relative path for production, full URL for development
const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:4000/api' : '/api');

interface UsePromotionsResult {
  promotions: ProductPromotion[];
  total: number;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function usePromotions(params?: {
  page?: number;
  pageSize?: number;
  isActive?: boolean;
}): UsePromotionsResult {
  const [promotions, setPromotions] = useState<ProductPromotion[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchPromotions = async () => {
    try {
      setLoading(true);
      setError(null);

      const queryParams = new URLSearchParams();
      if (params?.page) queryParams.append('page', params.page.toString());
      if (params?.pageSize) queryParams.append('pageSize', params.pageSize.toString());
      if (params?.isActive !== undefined) queryParams.append('isActive', params.isActive.toString());

      const response = await fetch(`${API_URL}/promotions?${queryParams}`);
      const result = await response.json();
      
      // Handle both wrapped and unwrapped responses
      const data = result.data || result;
      setPromotions(data.items || []);
      setTotal(data.total || 0);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch promotions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPromotions();
  }, [params?.page, params?.pageSize, params?.isActive]);

  return { promotions, total, loading, error, refetch: fetchPromotions };
}

export function useActivePromotions(params?: {
  take?: number;
}): UsePromotionsResult {
  const [promotions, setPromotions] = useState<ProductPromotion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchPromotions = async () => {
    try {
      setLoading(true);
      setError(null);

      const queryParams = new URLSearchParams();
      if (params?.take) queryParams.append('take', params.take.toString());

      const response = await fetch(`${API_URL}/promotions/active?${queryParams}`);
      const result = await response.json();
      
      // Handle both wrapped and unwrapped responses
      const data = result.data || result;
      setPromotions(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch active promotions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPromotions();
  }, [params?.take]);

  return { promotions, total: promotions.length, loading, error, refetch: fetchPromotions };
}