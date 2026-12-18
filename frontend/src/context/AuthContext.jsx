import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as authApi from '../api/authApi';
import { AUTH_TOKEN_STORAGE_KEY, ACTIVE_BUSINESS_STORAGE_KEY } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [businessCount, setBusinessCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    localStorage.removeItem(ACTIVE_BUSINESS_STORAGE_KEY);
    setUser(null);
    setBusinessCount(0);
  }, []);

  const refreshMe = useCallback(async () => {
    const token = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (!token) {
      setUser(null);
      setBusinessCount(0);
      setLoading(false);
      return null;
    }

    try {
      const data = await authApi.getMe();
      setUser(data.user);
      setBusinessCount(data.businessCount ?? 0);
      return data;
    } catch {
      clearSession();
      return null;
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  useEffect(() => {
    const onUnauthorized = () => clearSession();
    window.addEventListener('gp:unauthorized', onUnauthorized);
    return () => window.removeEventListener('gp:unauthorized', onUnauthorized);
  }, [clearSession]);

  const login = useCallback(async (credentials) => {
    const data = await authApi.login(credentials);
    localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, data.token);
    setUser(data.user);
    return data;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await authApi.register(payload);
    localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, data.token);
    setUser(data.user);
    setBusinessCount(0);
    return data;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)) {
        await authApi.logout();
      }
    } catch {
      // Ignore if session already expired
    } finally {
      clearSession();
    }
  }, [clearSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        businessCount,
        isAuthenticated: Boolean(user),
        loading,
        login,
        register,
        logout,
        refreshMe
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
