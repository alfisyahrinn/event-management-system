// Small fetch wrapper for the JSON "live" endpoints (scan, draw, stage commands).
// It adds the CSRF token Laravel expects and the device token used by the big screens.

export interface ApiSuccess<T> {
  ok: true;
  data: T;
}

export interface ApiFailure {
  ok: false;
  error: string;
  status: number;
}

export type ApiResult<T> = ApiSuccess<T> | ApiFailure;

/** Type guard: with strict mode off, `if (!result.ok)` does not narrow the union, this does. */
export function failed<T>(result: ApiResult<T>): result is ApiFailure {
  return !result.ok;
}

// The app may live in a sub-folder (https://host/lucky-draw). The server tells us which one in a <meta> tag.
export const BASE_PATH: string = (document.querySelector('meta[name="app-base"]')?.getAttribute('content') ?? '').replace(/\/$/, '');

/**
 * "/events" -> "/lucky-draw/events". Only for paths written in the code; full URLs and data: URLs are left alone.
 * Always adds the prefix once (no "already prefixed?" guess): the folder may share its name with a route, e.g. /lucky-draw/control.
 */
export function withBase(path: string): string {
  return BASE_PATH && path.startsWith('/') && !path.startsWith('//') ? BASE_PATH + path : path;
}

/** "/lucky-draw/events" -> "/events" (for comparing a page URL with the menu paths). */
export function stripBase(path: string): string {
  return BASE_PATH && (path === BASE_PATH || path.startsWith(`${BASE_PATH}/`)) ? path.slice(BASE_PATH.length) || '/' : path;
}

const STAGE_TOKEN_KEY = 'pim_stage_token';

function readCookie(name: string): string {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : '';
}

/** Remembers the device token for this browser tab, so reloads keep working without it in the address bar. */
export function rememberStageToken(token: string | null): void {
  try {
    if (token) sessionStorage.setItem(STAGE_TOKEN_KEY, token);
  } catch {
    // storage blocked: the token then only lives in the address bar
  }
}

export function stageToken(): string | null {
  try {
    return sessionStorage.getItem(STAGE_TOKEN_KEY);
  } catch {
    return null;
  }
}

/** Headers every request to a protected endpoint needs. Also used for Inertia reloads on the big screens. */
export function authHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    'X-XSRF-TOKEN': readCookie('XSRF-TOKEN'),
  };
  const token = stageToken();
  if (token) headers['X-Stage-Token'] = token;
  return headers;
}

function firstError(payload: unknown, fallback: string): string {
  if (payload && typeof payload === 'object') {
    const body = payload as { message?: string; errors?: Record<string, string[]> };
    const first = body.errors ? Object.values(body.errors)[0]?.[0] : undefined;
    return first ?? body.message ?? fallback;
  }
  return fallback;
}

const STATUS_MESSAGES: Record<number, string> = {
  401: 'Sesi Anda berakhir. Silakan login kembali.',
  403: 'Anda tidak memiliki izin untuk aksi ini.',
  404: 'Data tidak ditemukan.',
  419: 'Sesi kedaluwarsa. Muat ulang halaman lalu coba lagi.',
  429: 'Terlalu banyak permintaan. Coba lagi sebentar.',
};

export async function api<T = Record<string, unknown>>(
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  url: string,
  body?: unknown,
): Promise<ApiResult<T>> {
  try {
    const response = await fetch(withBase(url), {
      method,
      credentials: 'same-origin',
      headers: { ...authHeaders(), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    const payload: unknown = await response.json().catch((): null => null);

    if (response.ok) return { ok: true, data: payload as T };

    if (response.status === 401) window.location.assign(withBase('/login'));

    const fallback = STATUS_MESSAGES[response.status] ?? 'Terjadi kesalahan pada server.';
    return { ok: false, status: response.status, error: response.status === 422 ? firstError(payload, fallback) : fallback };
  } catch {
    return { ok: false, status: 0, error: 'Tidak dapat terhubung ke server. Periksa jaringan Anda.' };
  }
}

/** camelCase keys -> snake_case, top level only (the API expects snake_case). */
export function snakeKeys(input: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(input).map(([key, value]) => [
      // `active` is called `is_active` in the database for every model
      key === 'active' ? 'is_active' : key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`),
      value,
    ]),
  );
}
