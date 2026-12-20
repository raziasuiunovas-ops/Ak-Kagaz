import { apiClient } from './api';

export interface Review {
  id: string;
  productId: string | null;
  userId: string;
  rating: number;
  title: string | null;
  comment: string | null;
  authorName: string;
  source: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  verifiedPurchase: boolean;
  helpful: number;
  notHelpful: number;
  moderatedBy: string | null;
  moderatedAt: string | null;
  moderationNotes: string | null;
  createdAt: string;
  updatedAt: string;
  images?: ReviewMedia[];
  user?: {
    id: string;
    email: string;
    profile: {
      firstName: string | null;
      lastName: string | null;
    } | null;
  };
  product?: {
    id: string;
    sku: string;
    slug: string;
    translations: Array<{
      locale: string;
      name: string;
    }>;
  } | null;
}

export type ReviewMediaType = 'IMAGE' | 'VIDEO';

export interface ReviewMedia {
  id: string;
  url: string;
  mediaType: ReviewMediaType;
  altText: string | null;
  sortOrder: number;
}

export interface ProductReviewsResponse {
  data: Review[];
  stats: {
    count: number;
    averageRating: number;
  };
}

export interface CreateProductReviewDto {
  rating: number;
  comment: string;
  media: Array<{ key: string; type: ReviewMediaType }>;
}

export interface UploadedReviewMedia {
  key: string;
  type: ReviewMediaType;
}

export interface ReviewsResponse {
  data: Review[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface CreateReviewDto {
  productId?: string;
  rating: number;
  title?: string;
  comment?: string;
  authorName: string;
  source?: string;
}

export interface UpdateReviewDto {
  rating?: number;
  title?: string;
  comment?: string;
  authorName?: string;
  source?: string;
  moderationNotes?: string;
}

export interface ApproveReviewDto {
  moderationNotes?: string;
}

export interface RejectReviewDto {
  moderationNotes: string;
}

export interface ReviewStats {
  total: number;
  approved: number;
  pending: number;
  rejected: number;
  avgRating: number;
}

export const reviewsApi = {
  // Public endpoints
  getApprovedReviews: (limit = 10): Promise<Review[]> => {
      return apiClient.getPublic<Review[]>('reviews/approved', { params: { limit } });
  },

  getProductReviews: (productId: string): Promise<ProductReviewsResponse> => {
    return apiClient.get<ProductReviewsResponse>(`reviews/product/${encodeURIComponent(productId)}`, {
      params: { limit: 50 },
    });
  },

  createProductReview: (productId: string, data: CreateProductReviewDto): Promise<Review> => {
    return apiClient.post<Review>(`reviews/product/${encodeURIComponent(productId)}`, data);
  },

  uploadProductReviewMedia: async (
    file: File,
    onProgress?: (loaded: number, total: number) => void,
  ): Promise<UploadedReviewMedia> => {
    const signedUpload = await apiClient.post<{ uploadUrl: string; key: string }>(
      'reviews/product/upload-url',
      { filename: file.name, contentType: file.type, size: file.size },
    );

    await new Promise<void>((resolve, reject) => {
      const request = new XMLHttpRequest();
      request.open('PUT', signedUpload.uploadUrl);
      request.setRequestHeader('Content-Type', file.type);
      request.upload.onprogress = (event) => {
        onProgress?.(event.loaded, event.lengthComputable ? event.total : file.size);
      };
      request.onload = () => {
        if (request.status >= 200 && request.status < 300) {
          resolve();
        } else {
          reject(new Error(`Upload failed (${request.status})`));
        }
      };
      request.onerror = () => reject(new Error('Upload failed'));
      request.send(file);
    });

    return {
      key: signedUpload.key,
      type: file.type.startsWith('video/') ? 'VIDEO' : 'IMAGE',
    };
  },

  createReview: (data: CreateReviewDto): Promise<Review> => {
    return apiClient.post<Review>('reviews', data);
  },

  // Admin endpoints
  getAllReviews: async (params?: {
    page?: number;
    limit?: number;
    productId?: string;
    status?: string;
  }): Promise<ReviewsResponse> => {
    console.log('[ReviewsAPI] getAllReviews called with params:', params);
    
    // Удаляем undefined/пустые параметры
    const cleanParams: Record<string, any> = {};
    if (params?.page) cleanParams.page = params.page;
    if (params?.limit) cleanParams.limit = params.limit;
    if (params?.productId) cleanParams.productId = params.productId;
    if (params?.status) cleanParams.status = params.status;
    
    console.log('[ReviewsAPI] Clean params:', cleanParams);
    
    try {
      const response = await apiClient.get<ReviewsResponse>('reviews', { params: cleanParams });
      console.log('[ReviewsAPI] getAllReviews response:', {
        dataLength: response.data?.length || 0,
        meta: response.meta
      });
      return response;
    } catch (error) {
      console.error('[ReviewsAPI] getAllReviews error:', error);
      throw error;
    }
  },

  getReviewById: (id: string): Promise<Review> => {
    return apiClient.get<Review>(`reviews/${id}`);
  },

  updateReview: (id: string, data: UpdateReviewDto): Promise<Review> => {
    return apiClient.put<Review>(`reviews/${id}`, data);
  },

  approveReview: (id: string, data?: ApproveReviewDto): Promise<Review> => {
    return apiClient.put<Review>(`reviews/${id}/approve`, data || {});
  },

  rejectReview: (id: string, data: RejectReviewDto): Promise<Review> => {
    return apiClient.put<Review>(`reviews/${id}/reject`, data);
  },

  deleteReview: (id: string): Promise<void> => {
    return apiClient.delete<void>(`reviews/${id}`);
  },

  // Statistics
  getReviewStats: async (): Promise<ReviewStats> => {
    const response = await apiClient.get<ReviewsResponse>('reviews', {
      params: { limit: 1 },
    });

    // Получаем статистику по статусам
    const [approvedRes, pendingRes, rejectedRes] = await Promise.all([
      apiClient.get<ReviewsResponse>('reviews', {
        params: { status: 'APPROVED', limit: 1 },
      }),
      apiClient.get<ReviewsResponse>('reviews', {
        params: { status: 'PENDING', limit: 1 },
      }),
      apiClient.get<ReviewsResponse>('reviews', {
        params: { status: 'REJECTED', limit: 1 },
      }),
    ]);

    return {
      total: response.meta.total,
      approved: approvedRes.meta.total,
      pending: pendingRes.meta.total,
      rejected: rejectedRes.meta.total,
      avgRating: 0, // Можно добавить расчет средней оценки
    };
  },
};
