export interface StoreInfo {
  id: string;
  key: string;
  titleRu: string;
  titleKy: string;
  descriptionRu: string;
  descriptionKy: string;
  address?: string;
  phone?: string;
  email?: string;
  workingHours?: string;
  imageUrl?: string;
  latitude?: number;
  longitude?: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateStoreInfoDto {
  key: string;
  titleRu: string;
  titleKy: string;
  descriptionRu: string;
  descriptionKy: string;
  address?: string;
  phone?: string;
  email?: string;
  workingHours?: string;
  imageUrl?: string;
  latitude?: number;
  longitude?: number;
  isActive?: boolean;
}

export interface UpdateStoreInfoDto {
  key?: string;
  titleRu?: string;
  titleKy?: string;
  descriptionRu?: string;
  descriptionKy?: string;
  address?: string;
  phone?: string;
  email?: string;
  workingHours?: string;
  imageUrl?: string;
  latitude?: number;
  longitude?: number;
  isActive?: boolean;
}
