export interface ProductPromotion {
  id: string;
  productId: string;
  nameRu: string;
  nameKy: string;
  descriptionRu?: string;
  descriptionKy?: string;
  shortDescriptionRu?: string;
  shortDescriptionKy?: string;
  promotionalPrice: number;
  originalPrice: number;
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
}

