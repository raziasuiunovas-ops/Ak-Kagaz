import type { QueryClient, QueryKey } from '@tanstack/react-query';

const STORAGE_KEY = 'kans-optom-public-home-v1';
const MAX_AGE = 120_000;
const MAX_LENGTH = 700_000;
const SNAPSHOT_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

type Entry = { key: QueryKey; data: unknown; updatedAt: number };

// Only public homepage queries belong in persistent storage.
function isPublicHomeKey(key: QueryKey): boolean {
  const [name, detail] = key;
  if (name === 'recommendations') return detail === 'popular' || detail === 'trending';
  if (name === 'campaigns') return detail === 'active';
  if (name === 'promotions') return detail === 'active' && key[2] === 8;
  if (!detail || typeof detail !== 'object') return false;
  const params = detail as Record<string, unknown>;
  if (name === 'categories') return params.limit === 4 && params.isActive === true;
  if (name === 'products') return params.limit === 30 && params.status === 'ACTIVE' && !params.search && !params.categoryId && !params.brandId;
  if (name === 'bundles') return params.isActive === true && !params.type;
  return false;
}

export function installPublicStorefrontCache(client: QueryClient) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw && raw.length <= MAX_LENGTH) {
      const entries: Entry[] = JSON.parse(raw);
      if (Array.isArray(entries)) {
        for (const entry of entries) {
          if (Array.isArray(entry.key) && isPublicHomeKey(entry.key) &&
              Date.now() - entry.updatedAt < MAX_AGE && entry.data !== undefined) {
            // Render the saved public data immediately and revalidate in the background.
            client.setQueryData(entry.key, entry.data, { updatedAt: 0 });
          }
        }
      }
    }
  } catch { /* Storage can be unavailable in private browsing. */ }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const save = () => {
    const entries: Entry[] = client.getQueryCache().getAll()
      .filter((query) => isPublicHomeKey(query.queryKey) && query.state.dataUpdatedAt > 0 && query.state.data !== undefined)
      .map((query) => ({ key: query.queryKey, data: query.state.data, updatedAt: query.state.dataUpdatedAt }));
    try {
      const serialized = JSON.stringify(entries);
      if (serialized.length <= MAX_LENGTH) localStorage.setItem(STORAGE_KEY, serialized);
    } catch { /* The live queries still work without storage. */ }
  };
  const unsubscribe = client.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success' || !isPublicHomeKey(event.query.queryKey)) return;
    clearTimeout(timer);
    timer = setTimeout(save, 750);
  });
  window.addEventListener('pagehide', save);
  return () => {
    clearTimeout(timer);
    unsubscribe();
    window.removeEventListener('pagehide', save);
  };
}

const requestedLocales = new Set<string>();

declare global {
  interface Window {
    __storefrontSnapshot?: { locale: string; response: Promise<Response | null> };
  }
}

export function loadPublicStorefrontSnapshot(client: QueryClient, locale: string) {
  if (!['ru', 'ky'].includes(locale) || requestedLocales.has(locale)) return;
  requestedLocales.add(locale);
  // Never replace data already returned by the API or restored from storage.
  const early = window.__storefrontSnapshot;
  const response = early?.locale === locale ? early.response : fetch(`/storefront-snapshot-${locale}.json`, { credentials: 'omit' });
  void response
    .then((response) => response?.ok ? response.json() : null)
    .then((snapshot: { generatedAt: number; entries: Entry[] } | null) => {
      if (!snapshot || !Array.isArray(snapshot.entries) ||
          !Number.isFinite(snapshot.generatedAt) || Date.now() - snapshot.generatedAt > SNAPSHOT_MAX_AGE) return;
      for (const entry of snapshot.entries) {
        if (Array.isArray(entry.key) && isPublicHomeKey(entry.key) && entry.data !== undefined &&
            client.getQueryData(entry.key) === undefined) {
          client.setQueryData(entry.key, entry.data, { updatedAt: 0 });
        }
      }
    })
    .catch(() => { /* Live requests remain available if the snapshot cannot be loaded. */ });
}
