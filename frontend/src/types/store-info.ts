export interface StoreInfo {
  id: string;
  key: string;
  titleRu: string;
  titleKy: string;
  descriptionRu: string;
  descriptionKy: string;
  address?: string;
  addressRu?: string;
  addressKy?: string;
  phone?: string;
  email?: string;
  workingHours?: string;
  imageUrl?: string;
  latitude?: number;
  longitude?: number;
  twoGisUrl?: string;
  googleMapsUrl?: string;
  googleMapsDirectionsUrl?: string;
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
  addressRu?: string;
  addressKy?: string;
  phone?: string;
  email?: string;
  workingHours?: string;
  imageUrl?: string;
  latitude?: number;
  longitude?: number;
  twoGisUrl?: string;
  googleMapsUrl?: string;
  googleMapsDirectionsUrl?: string;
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
