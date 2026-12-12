const isRemoteOrigin =
  typeof window !== 'undefined' &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1';

const defaultApiBaseUrl = isRemoteOrigin
  ? `${window.location.origin}/api`
  : 'http://localhost:8080/api';

const defaultWsBaseUrl = isRemoteOrigin
  ? `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws`
  : 'ws://localhost:8080/ws';

export const env = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || defaultApiBaseUrl,
  wsBaseUrl: import.meta.env.VITE_WS_BASE_URL || defaultWsBaseUrl,
  appName: 'EduConnect',
} as const;
