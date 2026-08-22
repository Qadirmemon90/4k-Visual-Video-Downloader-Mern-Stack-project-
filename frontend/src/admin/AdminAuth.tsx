import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Outlet } from 'react-router';
import { adminRequest } from './api';

interface AdminUser { email: string }
interface AuthState {
  admin: AdminUser | null;
  csrfToken: string;
  loading: boolean;
  login(email: string, password: string): Promise<void>;
  logout(): Promise<void>;
  logoutAll(): Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [csrfToken, setCsrfToken] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminRequest<{ admin: AdminUser; csrfToken: string }>('/me')
      .then((data) => { setAdmin(data.admin); setCsrfToken(data.csrfToken); })
      .catch(() => { setAdmin(null); setCsrfToken(''); })
      .finally(() => setLoading(false));
  }, []);

  const value = useMemo<AuthState>(() => ({
    admin, csrfToken, loading,
    async login(email, password) {
      const data = await adminRequest<{ admin: AdminUser; csrfToken: string }>('/login', { method: 'POST', body: JSON.stringify({ email, password }) });
      setAdmin(data.admin); setCsrfToken(data.csrfToken);
    },
    async logout() { await adminRequest('/logout', { method: 'POST' }, csrfToken); setAdmin(null); setCsrfToken(''); },
    async logoutAll() { await adminRequest('/logout-all', { method: 'POST' }, csrfToken); setAdmin(null); setCsrfToken(''); },
  }), [admin, csrfToken, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function AdminAuthBoundary() { return <AdminAuthProvider><Outlet/></AdminAuthProvider>; }

export function useAdminAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('AdminAuthProvider is missing.');
  return value;
}
