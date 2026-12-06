import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { reviewsApi, type CreateProductReviewDto } from '@/services/reviews.api';

export function useProductReviews(productId: string) {
  return useQuery({
    queryKey: ['reviews', 'product', productId],
    queryFn: () => reviewsApi.getProductReviews(productId),
    enabled: Boolean(productId),
  });
}

export function useCreateProductReview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ productId, review }: { productId: string; review: CreateProductReviewDto }) =>
      reviewsApi.createProductReview(productId, review),
    onSuccess: (_review, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['reviews', 'product', variables.productId] });
    },
  });
}
