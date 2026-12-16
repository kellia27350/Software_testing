import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { apiRequest } from '../api';

const TOKEN_KEY = 'clf_auth_token';
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const saved = await SecureStore.getItemAsync(TOKEN_KEY);
        if (saved) {
          const data = await apiRequest('/api/auth/me', { token: saved });
          if (active && data && data.user) {
            setToken(saved);
            setUser(data.user);
          }
        }
      } catch (error) {
        // Saved session is no longer valid. Clear it.
        SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {});
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const saveSession = useCallback(async (data) => {
    setToken(data.token);
    setUser(data.user);
    try {
      await SecureStore.setItemAsync(TOKEN_KEY, data.token);
    } catch (error) {
      // Storage is not available (for example on web). The session still works in memory.
    }
  }, []);

  const login = useCallback(
    async (email, password) => {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      await saveSession(data);
      return data.user;
    },
    [saveSession]
  );

  const register = useCallback(
    async (form) => {
      const data = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: form,
      });
      await saveSession(data);
      return data.user;
    },
    [saveSession]
  );

  const logout = useCallback(async () => {
    setToken(null);
    setUser(null);
    try {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    } catch (error) {
      // Nothing to clear.
    }
  }, []);

  const value = useMemo(
    () => ({ token, user, loading, login, register, logout }),
    [token, user, loading, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}
