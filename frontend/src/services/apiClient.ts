import { env } from '../config/env';

const TOKEN_KEY = 'educonnect_token';

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const token = localStorage.getItem(TOKEN_KEY);
  const headers = new Headers(options.headers);
  headers.set('Content-Type', 'application/json');
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${env.apiBaseUrl}${endpoint}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error(
      `Không thể kết nối tới máy chủ Backend (${env.apiBaseUrl}). Hãy chắc chắn Backend Java Spring Boot đang chạy.`,
    );
  }

  if (response.status === 401) {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem('educonnect_user');
  }

  if (!response.ok) {
    let errorMessage =
      response.status === 403
        ? 'Phiên đăng nhập không hợp lệ hoặc bạn không có quyền thực hiện thao tác này (403). Vui lòng đăng xuất và đăng nhập lại.'
        : `API Error ${response.status}: ${response.statusText}`;
    try {
      const payload = (await response.json()) as { message?: string };
      if (payload?.message) {
        errorMessage = payload.message;
      }
    } catch {
      // Fall back to HTTP status text when response body is not JSON.
    }
    throw new Error(errorMessage);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}
