import { apiClient } from './api';
import { brand } from '@/config/brand';

export interface StoreSetting {
  id: string;
  key: string;
  value: string;
  type: string;
  description: string | null;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SiteSettings {
  phones: string[];
  email: string;
  address: string;
  workingHours: string;
  latitude: number;
  longitude: number;
  mapZoom: number;
  social: {
    instagram?: string;
    whatsapp?: string;
    '2gis'?: string;
  };
  description: {
    ru: string;
    ky: string;
  };
}

export function parseBrandSettings(settings: StoreSetting[] | undefined): SiteSettings | null {
  if (!settings?.some((setting) => setting.key === 'site.kansoptom.name' && setting.value === brand.name)) return null;
  const prefix = 'site.kansoptom.';
  const scoped = settings.filter((setting) => setting.key.startsWith(prefix)).map((setting) => {
    const key = setting.key.slice(prefix.length);
    return { ...setting, key: key.startsWith('social.') ? key : `site.${key}` };
  });
  return parseSettings(scoped);
}

export const settingsApi = {
  // Public API - no auth required
  getPublic: () => apiClient.get<StoreSetting[]>('/settings/public'),

  // Admin API - requires auth
  getAll: () => apiClient.get<StoreSetting[]>('/settings'),
  
  getOne: (key: string) => apiClient.get<StoreSetting>(`/settings/${key}`),
  
  create: (data: { key: string; value: string; type: string; description?: string; isPublic?: boolean }) =>
    apiClient.post<StoreSetting>('/settings', data),
  
  update: (key: string, value: string) =>
    apiClient.put<StoreSetting>(`/settings/${key}`, { value }),
  
  bulkUpdate: (settings: { key: string; value: string; type: string; description?: string; isPublic?: boolean }[]) =>
    apiClient.post<StoreSetting[]>('/settings/bulk', { settings }),
  
  delete: (key: string) => apiClient.delete(`/settings/${key}`),
};

// Helper to convert flat settings to structured format
export function parseSettings(settings: StoreSetting[]): SiteSettings {
  const settingsMap = new Map(settings.map(s => [s.key, s.value]));
  
  return {
    phones: [
      settingsMap.get('site.phone.1'),
      settingsMap.get('site.phone.2'),
      settingsMap.get('site.phone.3'),
    ].filter(Boolean) as string[],
    email: settingsMap.get('site.email') || '',
    address: settingsMap.get('site.address') || '',
    workingHours: settingsMap.get('site.working_hours') || '',
    latitude: parseFloat(settingsMap.get('site.latitude') || '40.5283'),
    longitude: parseFloat(settingsMap.get('site.longitude') || '72.7985'),
    mapZoom: parseInt(settingsMap.get('site.map.zoom') || '16', 10),
    social: {
      instagram: settingsMap.get('social.instagram'),
      whatsapp: settingsMap.get('social.whatsapp'),
      '2gis': settingsMap.get('social.2gis'),
    },
    description: {
      ru: settingsMap.get('site.description.ru') || '',
      ky: settingsMap.get('site.description.ky') || '',
    },
  };
}
