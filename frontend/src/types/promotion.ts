export interface ProductPromotion {
  id: string;
  productId: string;
  nameRu: string;
  nameKy: string;
  descriptionRu?: string;
  descriptionKy?: string;
  shortDescriptionRu?: string;
  shortDescriptionKy?: string;
  promotionalPrice: number | string; // Can be Decimal from Prisma
  originalPrice: number | string; // Can be Decimal from Prisma
  thumbnailUrl?: string;
  imageUrls: string[];
  badgeText: string;
  badgeColor: string;
  startDate: string;
  endDate?: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  productSlug?: string; // Added for linking to product detail page
}

