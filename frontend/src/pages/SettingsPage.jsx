import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, LogOut, RefreshCw, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBusiness } from '../context/BusinessContext';
import { checkHealth } from '../api/client';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/common/Card';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export default function SettingsPage() {
  const { user, businessCount, logout } = useAuth();
  const { activeBusiness } = useBusiness();
  const navigate = useNavigate();

  const [health, setHealth] = useState(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [healthError, setHealthError] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const loadHealth = useCallback(async () => {
    setHealthLoading(true);
    setHealthError(null);
    try {
      const data = await checkHealth();
      setHealth(data);
    } catch (err) {
      setHealthError(err);
    } finally {
      setHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  const handleLogoutAll = async () => {
    setLoggingOut(true);
    await logout();
    navigate('/login');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage your GrowthPilot AI session, active workspace overview, and backend service diagnostics."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Account & Security" subtitle="Authenticated via JWT Bearer token with server-side revocation">
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <User className="mt-0.5 h-5 w-5 text-brand-600" />
              <div className="text-sm">
                <p className="font-semibold text-slate-900">{user?.name}</p>
                <p className="text-slate-600">{user?.email}</p>
                <p className="mt-1 text-xs text-slate-500">
                  Owned Businesses: <span className="font-medium text-slate-700">{businessCount}</span>
                </p>
              </div>
            </div>

            {activeBusiness && (
              <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
                <ShieldCheck className="mt-0.5 h-5 w-5 text-emerald-600" />
                <div className="text-sm">
                  <p className="font-semibold text-slate-900">Active Business: {activeBusiness.name}</p>
                  <p className="text-xs text-slate-500">
                    Category: {activeBusiness.category} • Bank ID:{' '}
                    <code className="font-mono">{activeBusiness.hindsightBankId}</code>
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleLogoutAll}
              disabled={loggingOut}
              className="inline-flex items-center gap-2 rounded-lg border border-rose-300 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-60"
            >
              <LogOut className="h-4 w-4" />
              {loggingOut ? 'Invalidating session...' : 'Sign Out & Invalidate Session Token'}
            </button>
          </div>
        </Card>

        <Card
          title="System Health & Integrations"
          subtitle="Live backend, SQLite, and Hindsight status"
          action={
            <button
              type="button"
              onClick={loadHealth}
              disabled={healthLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${healthLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          }
        >
          <ErrorBanner error={healthError} onRetry={loadHealth} />
          {healthLoading && !health ? (
            <LoadingSpinner label="Checking service health..." />
          ) : health ? (
            <dl className="divide-y divide-slate-100 text-sm">
              <div className="flex items-center justify-between py-2.5">
                <dt className="flex items-center gap-2 text-slate-600">
                  <Activity className="h-4 w-4 text-emerald-600" />
                  Backend API
                </dt>
                <dd className="font-semibold capitalize text-emerald-700">{health.status}</dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-600">SQLite Database</dt>
                <dd className="font-semibold capitalize text-slate-900">
                  {health.services?.database}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-600">Hindsight Memory Service</dt>
                <dd className="font-semibold capitalize text-slate-900">
                  {health.services?.hindsight}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-600">Server Uptime</dt>
                <dd className="font-mono text-slate-900">{health.uptimeSeconds}s</dd>
              </div>
            </dl>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
