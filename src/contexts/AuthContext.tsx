import { createContext, useContext, useState, type ReactNode } from 'react';
import type { AuthState, AuthUser, LoginCredentials, UserRole } from '../types/auth';

interface AuthContextValue extends AuthState {
  login: (credentials: LoginCredentials) => void;
  logout: () => void;
}

const STORAGE_USER_KEY = 'educonnect_user';
const STORAGE_TOKEN_KEY = 'educonnect_token';

const roleLabels: Record<UserRole, string> = {
  STUDENT: '[Tên học viên]',
  TEACHER: '[Tên giáo viên]',
  ADMIN: '[Tên Admin]',
  PARENT: '[Tên phụ huynh]',
};

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredAuth(): AuthState {
  try {
    const rawUser = localStorage.getItem(STORAGE_USER_KEY);
    const token = localStorage.getItem(STORAGE_TOKEN_KEY);
    if (!rawUser || !token) return { user: null, token: null, isAuthenticated: false };
    const user = JSON.parse(rawUser) as AuthUser;
    return { user, token, isAuthenticated: true };
  } catch {
    return { user: null, token: null, isAuthenticated: false };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>(readStoredAuth);

  const login = ({ email, role }: LoginCredentials) => {
    const user: AuthUser = {
      id: `session-${role.toLowerCase()}`,
      fullName: roleLabels[role],
      email: email.trim() || `[Email ${role.toLowerCase()}]`,
      role,
    };
    const token = `local-session-${role.toLowerCase()}`;
    localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(user));
    localStorage.setItem(STORAGE_TOKEN_KEY, token);
    setAuth({ user, token, isAuthenticated: true });
  };

  const logout = () => {
    localStorage.removeItem(STORAGE_USER_KEY);
    localStorage.removeItem(STORAGE_TOKEN_KEY);
    setAuth({ user: null, token: null, isAuthenticated: false });
  };

  return (
    <AuthContext.Provider value={{ ...auth, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
