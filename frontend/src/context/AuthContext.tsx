import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import apiClient from '../api/apiClient';

export interface User {
  id: string;
  email: string;
  username: string;
  discriminatorCode: string;
  providerUserName?: string | null;
  avatarUrl?: string | null;
  isActive: boolean;
}

interface RawBackendUser {
  ID?: string;
  id?: string;
  EMAIL?: string;
  email?: string;
  USERNAME?: string;
  username?: string;
  DESCRIMINATOR_CODE?: string;
  discriminator_code?: string;
  PROVIDER_USER_NAME?: string | null;
  provider_user_name?: string | null;
  PROVIDER_AVATAR_URL?: string | null;
  avatar_url?: string | null;
  IS_ACTIVE?: boolean | null;
  is_active?: boolean | null;
}

function normalizeUser(raw: RawBackendUser): User {
  const email = raw.EMAIL ?? raw.email ?? '';
  const fallbackName = email.includes('@') ? email.split('@')[0] : 'user';

  return {
    id: raw.ID ?? raw.id ?? '',
    email,
    username: raw.USERNAME ?? raw.username ?? raw.PROVIDER_USER_NAME ?? fallbackName,
    discriminatorCode: raw.DESCRIMINATOR_CODE ?? raw.discriminator_code ?? '#0000',
    providerUserName: raw.PROVIDER_USER_NAME ?? raw.provider_user_name ?? null,
    avatarUrl: raw.PROVIDER_AVATAR_URL ?? raw.avatar_url ?? null,
    isActive: raw.IS_ACTIVE ?? raw.is_active ?? true,
  };
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (token: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchUser = useCallback(async () => {
    try {
      const token = localStorage.getItem('access_token');

      if (!token) {
        try {
          const refreshRes = await apiClient.post('/auth/refresh');
          if (refreshRes.data?.access_token) {
            localStorage.setItem('access_token', refreshRes.data.access_token);
          } else {
            throw new Error('No token returned');
          }
        } catch {
          setUser(null);
          setLoading(false);
          return;
        }
      }

      const response = await apiClient.get<RawBackendUser>('/users/me');
      setUser(normalizeUser(response.data));
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUser();

    const handleUnauthorized = () => {
      setUser(null);
    };
    window.addEventListener('auth:unauthorized', handleUnauthorized);

    return () => {
      window.removeEventListener('auth:unauthorized', handleUnauthorized);
    };
  }, [fetchUser]);

  const login = useCallback(
    async (token: string) => {
      localStorage.setItem('access_token', token);
      await fetchUser();
    },
    [fetchUser]
  );

  const logout = useCallback(async () => {
    try {
      await apiClient.post('/auth/logout');
    } catch (error) {
      console.error('Logout failed on backend, cleaning up local state regardless.', error);
    } finally {
      localStorage.removeItem('access_token');
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser: fetchUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
