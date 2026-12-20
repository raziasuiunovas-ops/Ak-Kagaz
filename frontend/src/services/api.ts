// API client configuration

// Both Vite's development proxy and Vercel's same-origin rewrite route /api
// to the backend. Keeping this relative also makes preview deployments work.
export const API_BASE_URL = '/api';

export interface FetchOptions extends RequestInit {
  params?: Record<string, string | number | boolean>;
  anonymous?: boolean;
}

/**
 * Base API client
 * Handles authentication, headers, and error responses
 */
class ApiClient {
  private baseURL: string;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
  }

  private getHeaders(): HeadersInit {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    };

    // Add auth token if exists
    const token = localStorage.getItem('access_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    return headers;
  }

  private buildURL(endpoint: string, params?: Record<string, string | number | boolean>): string {
    const baseURL = /^[a-z][a-z\d+.-]*:/i.test(this.baseURL)
      ? this.baseURL
      : new URL(this.baseURL, window.location.origin).toString();
    const normalizedBaseURL = baseURL.endsWith('/') ? baseURL : `${baseURL}/`;
    const normalizedEndpoint = endpoint.replace(/^\/+/, '');
    const url = new URL(normalizedEndpoint, normalizedBaseURL);

    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        url.searchParams.append(key, String(value));
      });
    }

    return url.toString();
  }

  async request<T>(endpoint: string, options: FetchOptions = {}): Promise<T> {
    const { params, anonymous, ...fetchOptions } = options;

    const url = this.buildURL(endpoint, params);
    const headers = anonymous ? {} : this.getHeaders();
    const requestHeaders = new Headers(headers);
    if (fetchOptions.body instanceof FormData) requestHeaders.delete('Content-Type');
    new Headers(fetchOptions.headers).forEach((value, key) => requestHeaders.set(key, value));

    const response = await fetch(url, {
      ...fetchOptions,
      ...(anonymous && { credentials: 'omit' as const }),
      headers: requestHeaders,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({
        message: 'An error occurred',
        statusCode: response.status,
      }));

      // Safe diagnostic logging without sensitive data
      console.error('[ApiClient] Request failed:', {
        endpoint,
        method: fetchOptions.method || 'GET',
        status: response.status,
        errorMessage: error.message,
        // DO NOT log: authorization headers, tokens, session IDs, request body
      });

      // При 401 очищаем токены, но НЕ редиректим автоматически
      // Пусть компоненты (AdminRoute, AuthRoute) сами решают что делать
      if (response.status === 401 && !anonymous) {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('access_token');
      }

      throw new Error(error.message || `HTTP error ${response.status}`);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const payload: unknown = await response.json();
    if (
      payload !== null &&
      typeof payload === 'object' &&
      'success' in payload &&
      'data' in payload
    ) {
      return (payload as { data: T }).data;
    }

    return payload as T;
  }

  async get<T>(endpoint: string, options?: FetchOptions): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'GET' });
  }

  async getPublic<T>(endpoint: string, options?: FetchOptions): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'GET', anonymous: true });
  }

  async post<T>(endpoint: string, data?: unknown, options?: FetchOptions): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async put<T>(endpoint: string, data?: unknown, options?: FetchOptions): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async patch<T>(endpoint: string, data?: unknown, options?: FetchOptions): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async delete<T>(endpoint: string, options?: FetchOptions): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'DELETE' });
  }
}

export const apiClient = new ApiClient(API_BASE_URL);
