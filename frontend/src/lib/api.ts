import {
  User,
  Custodian,
  CustodianOption,
  Location,
  Asset,
  AssetCondition,
  AssetMovement,
  AssetStats,
  BrandSettings,
  BrandSettingsUpdate,
  PublicAsset,
  PublicCustodian,
} from './types';
import { isPublicPath } from './public-path';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000';
const API_URL = `${BACKEND_URL}/api`;

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface ListParams {
  page?: number;
  limit?: number;
  search?: string;
}

type QueryValue = string | number | boolean | undefined;

function buildQueryString(params: object): string {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params) as [string, QueryValue][]) {
    if (value === undefined || value === '') continue;
    searchParams.set(key, String(value));
  }
  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

export interface LoginResponse {
  accessToken: string;
  user: User;
}

export interface BulkMovementActionResult {
  groupId: string;
  count: number;
}

interface UserPayloadBase {
  name?: string;
  email?: string;
  password?: string;
  role?: string;
  custodianId?: number | null;
}

export interface CreateUserPayload extends UserPayloadBase {
  name: string;
  email: string;
  password: string;
}

export type UpdateUserPayload = UserPayloadBase;

export interface CreateCustodianPayload {
  fullName: string;
  identifier: string;
  unit?: string;
  locationId?: number;
}

export interface UpdateCustodianPayload {
  fullName?: string;
  identifier?: string;
  unit?: string;
  locationId?: number | null;
}

export interface LocationPayload {
  canton?: string;
  parroquia?: string;
  lat?: number;
  lng?: number;
}

interface AssetPayloadBase {
  code?: string | null;
  previousCode?: string | null;
  brand?: string | null;
  model?: string | null;
  serialNumber?: string | null;
  location?: string | null;
  physicalLocation?: string | null;
  accountCode?: string | null;
  note?: string | null;
  custodianId?: number | null;
  locationId?: number | null;
  initialValue?: number | null;
  currentValue?: number | null;
  condition?: AssetCondition;
}

export interface CreateAssetPayload extends AssetPayloadBase {
  assetName: string;
}

export interface UpdateAssetPayload extends AssetPayloadBase {
  assetName?: string;
}

export interface AssetListParams extends ListParams {
  condition?: AssetCondition;
}

/**
 * Ends an expired session on a 401 from a private page. Public pages (the
 * landing, /login and /public/*) stay put: AuthProvider clears the session
 * itself when /auth/me answers with an ApiError, without a hard redirect.
 */
function redirectToLoginOnUnauthorized(status: number, url: string): void {
  if (status !== 401 || typeof window === 'undefined') return;
  if (url.includes('/auth/login') || isPublicPath(window.location.pathname)) return;
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = '/login';
}

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function fetcher<T>(endpoint: string, options?: RequestInit): Promise<T> {
  let token: string | null = null;
  if (typeof window !== 'undefined') {
    token = localStorage.getItem('token');
  }

  // Ensure endpoint doesn't double slash or miss slash
  const url = `${API_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  let response: Response;
  try {
    const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
    if (isHttps && BACKEND_URL.startsWith('http://')) {
      throw new Error('Conexión bloqueada por contenido mixto: frontend en HTTPS y backend en HTTP');
    }
    response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options?.headers,
      },
      mode: 'cors',
      signal: controller.signal,
    });
  } catch (err: unknown) {
    clearTimeout(timeout);
    const message = err instanceof Error ? err.message : '';
    const name = err instanceof Error ? err.name : '';
    if (message.includes('Failed to fetch') || name === 'AbortError' || message.includes('NetworkError')) {
      throw new Error('No se pudo conectar con el servidor. Verifica que el servidor esté encendido.');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    redirectToLoginOnUnauthorized(response.status, url);
    const error = (await response.json().catch(() => ({ message: 'Ocurrió un error' }))) as { message?: string };
    throw new ApiError(error.message || `Error ${response.status}: ${response.statusText}`, response.status);
  }

  return response.json();
}

async function fetcherMultipart<T>(endpoint: string, body: FormData, method = 'POST'): Promise<T> {
  let token: string | null = null;
  if (typeof window !== 'undefined') {
    token = localStorage.getItem('token');
  }
  const url = `${API_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body,
      mode: 'cors',
      signal: controller.signal,
    });
  } catch (err: unknown) {
    clearTimeout(timeout);
    const message = err instanceof Error ? err.message : '';
    const name = err instanceof Error ? err.name : '';
    if (name === 'AbortError') {
      throw new Error('La solicitud tardó demasiado. Intenta de nuevo.');
    }
    if (message.includes('Failed to fetch') || message.includes('NetworkError')) {
      throw new Error('No se pudo conectar con el servidor. Verifica que el servidor esté encendido.');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    redirectToLoginOnUnauthorized(response.status, url);
    const error = (await response.json().catch(() => ({ message: 'Ocurrió un error' }))) as { message?: string };
    throw new ApiError(error.message || `Error ${response.status}`, response.status);
  }
  return response.json();
}

export const api = {
  auth: {
    login: (credentials: { email: string; password: string }) =>
      fetcher<LoginResponse>('/auth/login', { method: 'POST', body: JSON.stringify(credentials) }),
    me: () => fetcher<User>('/auth/me'),
  },
  users: {
    getAll: (params?: ListParams & { includeInactive?: boolean }) =>
      fetcher<PaginatedResponse<User>>(`/users${buildQueryString(params ?? {})}`),
    getById: (id: number) => fetcher<User>(`/users/${id}`),
    create: (data: CreateUserPayload) => fetcher<User>('/users', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: UpdateUserPayload) =>
      fetcher<User>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (id: number) => fetcher<void>(`/users/${id}`, { method: 'DELETE' }),
  },
  custodians: {
    getAll: (params?: ListParams) =>
      fetcher<PaginatedResponse<Custodian>>(`/custodians${buildQueryString(params ?? {})}`),
    getOptions: () => fetcher<CustodianOption[]>('/custodians/options'),
    getById: (id: number) => fetcher<Custodian>(`/custodians/${id}`),
    create: (data: CreateCustodianPayload) =>
      fetcher<Custodian>('/custodians', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: UpdateCustodianPayload) =>
      fetcher<Custodian>(`/custodians/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (id: number) => fetcher<void>(`/custodians/${id}`, { method: 'DELETE' }),
  },
  locations: {
    getAll: (params?: ListParams) =>
      fetcher<PaginatedResponse<Location>>(`/locations${buildQueryString(params ?? {})}`),
    getAllUnpaginated: () => fetcher<Location[]>('/locations?all=true'),
    getById: (id: number) => fetcher<Location>(`/locations/${id}`),
    create: (data: LocationPayload) => fetcher<Location>('/locations', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: LocationPayload) =>
      fetcher<Location>(`/locations/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (id: number) => fetcher<void>(`/locations/${id}`, { method: 'DELETE' }),
  },
  assets: {
    getAll: (params?: AssetListParams) => fetcher<PaginatedResponse<Asset>>(`/assets${buildQueryString(params ?? {})}`),
    getStats: () => fetcher<AssetStats>('/assets/stats'),
    getById: (id: number) => fetcher<Asset>(`/assets/${id}`),
    create: (data: CreateAssetPayload) => fetcher<Asset>('/assets', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: UpdateAssetPayload) =>
      fetcher<Asset>(`/assets/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (id: number) => fetcher<void>(`/assets/${id}`, { method: 'DELETE' }),
  },
  movements: {
    getByAsset: (assetId: number) => fetcher<AssetMovement[]>(`/assets/${assetId}/movements`),
    getPendingForMe: () => fetcher<AssetMovement[]>('/movements/pending'),
    create: (assetId: number, data: { toCustodianId?: number; toLocationId?: number; note?: string }) =>
      fetcher<AssetMovement>(`/assets/${assetId}/movements`, { method: 'POST', body: JSON.stringify(data) }),
    confirm: (assetId: number, movementId: number, data: { note?: string }) =>
      fetcher<AssetMovement>(`/assets/${assetId}/movements/${movementId}/confirm`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    reject: (assetId: number, movementId: number) =>
      fetcher<AssetMovement>(`/assets/${assetId}/movements/${movementId}/reject`, { method: 'PATCH' }),
    createBulk: (data: { assetIds: number[]; toCustodianId?: number; toLocationId?: number; note?: string }) =>
      fetcher<{ groupId: string; movements: AssetMovement[] }>('/movements/bulk', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    confirmBulk: (groupId: string, data: { note?: string }) =>
      fetcher<BulkMovementActionResult>(`/movements/bulk/${groupId}/confirm`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    rejectBulk: (groupId: string) =>
      fetcher<BulkMovementActionResult>(`/movements/bulk/${groupId}/reject`, { method: 'PATCH' }),
  },
  public: {
    assets: {
      getAll: (params?: ListParams) =>
        fetcher<PaginatedResponse<PublicAsset>>(`/public/assets${buildQueryString(params ?? {})}`),
    },
    custodians: {
      getAll: (params?: ListParams) =>
        fetcher<PaginatedResponse<PublicCustodian>>(`/public/custodians${buildQueryString(params ?? {})}`),
    },
  },
  brandSettings: {
    get: () => fetcher<BrandSettings>('/brand-settings'),
    update: (data: BrandSettingsUpdate) =>
      fetcher<BrandSettings>('/brand-settings', { method: 'PATCH', body: JSON.stringify(data) }),
    uploadFile: (formData: FormData) =>
      fetcherMultipart<{ url: string; type: string }>('/brand-settings/upload', formData),
  },
};
