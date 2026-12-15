import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiRequest } from '../services/apiClient';
import type { AuthState, AuthUser, LoginCredentials, RegisterCredentials } from '../types/auth';

interface AuthContextValue extends AuthState {
  login: (credentials: LoginCredentials) => Promise<AuthUser>;
  register: (credentials: RegisterCredentials) => Promise<AuthUser>;
  logout: () => void;
  updateUser: (user: AuthUser) => void;
}

const STORAGE_USER_KEY = 'educonnect_user';
const STORAGE_TOKEN_KEY = 'educonnect_token';

interface AuthResponse {
  token: string;
  user: AuthUser;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredAuth(): AuthState {
  try {
    const rawUser = localStorage.getItem(STORAGE_USER_KEY);
    const token = localStorage.getItem(STORAGE_TOKEN_KEY);
    if (!rawUser || !token || token.startsWith('local-session-')) {
      localStorage.removeItem(STORAGE_USER_KEY);
      localStorage.removeItem(STORAGE_TOKEN_KEY);
      return { user: null, token: null, isAuthenticated: false };
    }
    const user = JSON.parse(rawUser) as AuthUser;
    return { user, token, isAuthenticated: true };
  } catch {
    return { user: null, token: null, isAuthenticated: false };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>(readStoredAuth);

  const persistAuth = (data: AuthResponse): AuthUser => {
    localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(data.user));
    localStorage.setItem(STORAGE_TOKEN_KEY, data.token);
    setAuth({ user: data.user, token: data.token, isAuthenticated: true });
    return data.user;
  };

  const login = async ({ email, password, role }: LoginCredentials): Promise<AuthUser> => {
    const data = await apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim(), password, role }),
    });
    return persistAuth(data);
  };

  const register = async ({ fullName, email, password, phone, role }: RegisterCredentials): Promise<AuthUser> => {
    const data = await apiRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        phone: phone?.trim() || undefined,
        role,
      }),
    });
    return persistAuth(data);
  };

  const logout = () => {
    localStorage.removeItem(STORAGE_USER_KEY);
    localStorage.removeItem(STORAGE_TOKEN_KEY);
    setAuth({ user: null, token: null, isAuthenticated: false });
  };

  const updateUser = (user: AuthUser) => {
    localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(user));
    setAuth(prev => ({ ...prev, user }));
  };

  useEffect(() => {
    if (!auth.token) return;
    let active = true;
    apiRequest<AuthUser>('/auth/me')
      .then((me) => {
        if (!active || !me) return;
        localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(me));
        setAuth(prev => (prev.token ? { ...prev, user: me } : prev));
      })
      .catch(() => { /* ignore transient offline errors */ });
    return () => { active = false; };
  }, [auth.token]);

  return (
    <AuthContext.Provider value={{ ...auth, login, register, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
