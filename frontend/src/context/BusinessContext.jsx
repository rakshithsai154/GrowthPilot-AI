import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as businessApi from '../api/businessApi';
import { ACTIVE_BUSINESS_STORAGE_KEY } from '../api/client';
import { useAuth } from './AuthContext';

const BusinessContext = createContext(null);

export function BusinessProvider({ children }) {
  const { isAuthenticated, refreshMe } = useAuth();
  const [businesses, setBusinesses] = useState([]);
  const [activeBusiness, setActiveBusiness] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => dismissToast(id), 4500);
    },
    [dismissToast]
  );

  const selectBusiness = useCallback(async (businessId) => {
    if (!businessId) {
      localStorage.removeItem(ACTIVE_BUSINESS_STORAGE_KEY);
      setActiveBusiness(null);
      return null;
    }

    localStorage.setItem(ACTIVE_BUSINESS_STORAGE_KEY, String(businessId));
    const full = await businessApi.getBusiness(businessId);
    setActiveBusiness(full);
    return full;
  }, []);

  const refreshBusinesses = useCallback(
    async (preferredId = null) => {
      if (!isAuthenticated) {
        setBusinesses([]);
        setActiveBusiness(null);
        return [];
      }

      setLoading(true);
      setError(null);
      try {
        const data = await businessApi.listBusinesses();
        const list = data.businesses || [];
        setBusinesses(list);

        if (list.length === 0) {
          localStorage.removeItem(ACTIVE_BUSINESS_STORAGE_KEY);
          setActiveBusiness(null);
          return [];
        }

        const storedId = Number(localStorage.getItem(ACTIVE_BUSINESS_STORAGE_KEY));
        const targetId =
          preferredId && list.some((b) => b.id === Number(preferredId))
            ? Number(preferredId)
            : list.some((b) => b.id === storedId)
              ? storedId
              : list[0].id;

        await selectBusiness(targetId);
        return list;
      } catch (err) {
        setError(err);
        return [];
      } finally {
        setLoading(false);
      }
    },
    [isAuthenticated, selectBusiness]
  );

  useEffect(() => {
    if (isAuthenticated) {
      refreshBusinesses();
    } else {
      setBusinesses([]);
      setActiveBusiness(null);
    }
  }, [isAuthenticated, refreshBusinesses]);

  const createBusinessProfile = useCallback(
    async (payload) => {
      const created = await businessApi.createBusiness(payload);
      await refreshBusinesses(created.id);
      await refreshMe();
      showToast(`Created business "${created.name}"`);
      return created;
    },
    [refreshBusinesses, refreshMe, showToast]
  );

  const updateBusinessProfile = useCallback(
    async (businessId, payload) => {
      const updated = await businessApi.updateBusiness(businessId, payload);
      setActiveBusiness(updated);
      setBusinesses((prev) =>
        prev.map((item) =>
          item.id === updated.id
            ? {
                ...item,
                name: updated.name,
                category: updated.category,
                location: updated.location,
                currency: updated.currency,
                monthlyMarketingBudget: updated.monthlyMarketingBudget
              }
            : item
        )
      );
      showToast('Business profile updated');
      return updated;
    },
    [showToast]
  );

  return (
    <BusinessContext.Provider
      value={{
        businesses,
        activeBusiness,
        activeBusinessId: activeBusiness?.id ?? null,
        loading,
        error,
        selectBusiness,
        refreshBusinesses,
        createBusinessProfile,
        updateBusinessProfile,
        toasts,
        showToast,
        dismissToast
      }}
    >
      {children}
    </BusinessContext.Provider>
  );
}

export function useBusiness() {
  const ctx = useContext(BusinessContext);
  if (!ctx) {
    throw new Error('useBusiness must be used inside BusinessProvider');
  }
  return ctx;
}
