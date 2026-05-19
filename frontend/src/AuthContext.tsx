import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
import { apiFetch, setSessionId, clearSessionId, setAuthToken, clearAuthToken, getAuthToken } from './api';

interface AuthUser {
  id: string;
  email: string;
  display_name: string;
}

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, displayName: string) => Promise<void>;
  loginWithFirebaseUser: (user: { uid: string; email: string; displayName: string }) => Promise<void>;
  logout: () => Promise<void>;
  isGuest: boolean;
  guestLogin: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const initSession = useCallback(async (token: string, displayName: string) => {
    const r = await apiFetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:8000'}/api/session/display-name`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Auth-Token': token,
      },
      body: JSON.stringify({ displayName, initialCash: 100000 }),
    });
    if (r.ok) {
      const data = await r.json();
      if (data.sessionId) {
        setSessionId(data.sessionId);
      }
    }
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (token) {
      apiFetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:8000'}/api/auth/me`, {
        headers: { 'X-Auth-Token': token },
      })
        .then(r => r.ok ? r.json() : null)
        .then(data => {
          if (data?.ok && data.user) {
            setUser(data.user);
          }
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const r = await apiFetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:8000'}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!r.ok) {
      const err = await r.json();
      throw new Error(err.detail || 'Giriş başarısız');
    }
    const data = await r.json();
    setAuthToken(data.token);
    setUser(data.user);
    await initSession(data.token, data.user.display_name);
  }, [initSession]);

  const loginWithFirebaseUser = useCallback(async (firebaseUser: { uid: string; email: string; displayName: string }) => {
    const user: AuthUser = {
      id: firebaseUser.uid,
      email: firebaseUser.email,
      display_name: firebaseUser.displayName,
    };

    clearAuthToken();
    setUser(user);
    setSessionId(firebaseUser.uid);

    try {
      const r = await apiFetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:8000'}/api/session/display-name`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Firebase-UID': firebaseUser.uid,
        },
        body: JSON.stringify({ displayName: firebaseUser.displayName, initialCash: 100000 }),
      });

      if (r.ok) {
        const data = await r.json();
        if (data.sessionId) {
          setSessionId(data.sessionId);
        }
      }
    } catch {
      // Session köprüsü başarısız olsa da yerel kullanıcıyı koru.
    }
  }, []);

  const register = useCallback(async (email: string, password: string, displayName: string) => {
    const r = await apiFetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:8000'}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, displayName }),
    });
    if (!r.ok) {
      const err = await r.json();
      throw new Error(err.detail || 'Kayıt başarısız');
    }
  }, []);

  const logout = useCallback(async () => {
    const token = getAuthToken();
    if (token) {
      await apiFetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:8000'}/api/auth/logout`, {
        method: 'POST',
        headers: { 'X-Auth-Token': token },
      });
    }
    clearAuthToken();
    clearSessionId();
    setUser(null);
  }, []);

  const guestLogin = useCallback(async () => {
    clearAuthToken();
    const displayName = 'Misafir_' + Math.random().toString(36).substring(7);
    const r = await apiFetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:8000'}/api/session/display-name`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName, initialCash: 100000, isGuest: true }),
    });
    if (!r.ok) throw new Error('Giriş başarısız');
    const data = await r.json();
    if (data.sessionId) {
      setSessionId(data.sessionId);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, loginWithFirebaseUser, logout, isGuest: !user, guestLogin }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
