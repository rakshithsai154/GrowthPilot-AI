import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Building2,
  Edit2,
  FileUp,
  Plus,
  Search,
  Trash2,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useBusiness } from '../context/BusinessContext';
import * as salesApi from '../api/salesApi';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { SalesEntryForm } from '../components/sales/SalesEntryForm';
import { SalesCsvUpload } from '../components/sales/SalesCsvUpload';
import { inputClassName } from '../components/common/FormField';
import { formatChannel, formatCurrency, formatNumber } from '../utils/formatters';

export default function SalesManagementPage() {
  const { activeBusiness, showToast } = useBusiness();

  const [salesData, setSalesData] = useState({ items: [], pagination: { page: 1, totalPages: 1, totalItems: 0 } });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [filters, setFilters] = useState({
    search: '',
    startDate: '',
    endDate: '',
    category: '',
    channel: '',
    page: 1
  });

  const [showForm, setShowForm] = useState(true);
  const [editingSale, setEditingSale] = useState(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const fetchSales = useCallback(async () => {
    if (!activeBusiness) return;
    setLoading(true);
    setError(null);
    try {
      const params = { page: filters.page, limit: 15 };
      if (filters.search.trim()) params.search = filters.search.trim();
      if (filters.startDate) params.startDate = filters.startDate;
      if (filters.endDate) params.endDate = filters.endDate;
      if (filters.category.trim()) params.category = filters.category.trim();
      if (filters.channel) params.channel = filters.channel;

      const data = await salesApi.listSales(activeBusiness.id, params);
      setSalesData(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [activeBusiness, filters]);

  useEffect(() => {
    fetchSales();
  }, [fetchSales]);

  if (!activeBusiness) {
    return (
      <EmptyState
        icon={Building2}
        title="Select or create a business first"
        description="Sales records are scoped to a business profile."
        action={
          <Link
            to="/profile"
            className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Go to Business Profile
          </Link>
        }
      />
    );
  }

  const handleCreateOrUpdate = async (payload) => {
    if (editingSale) {
      await salesApi.updateSale(activeBusiness.id, editingSale.id, payload);
      showToast('Sales record updated');
      setEditingSale(null);
    } else {
      await salesApi.createSale(activeBusiness.id, payload);
      showToast('Sales record added');
    }
    await fetchSales();
  };

  const handleImport = async (payload) => {
    const res = await salesApi.importSales(activeBusiness.id, payload);
    showToast(
      `Imported ${res.importedCount} sales records (${formatCurrency(res.totalImportedRevenue, activeBusiness.currency)})`
    );
    setFilters((prev) => ({ ...prev, page: 1 }));
    await fetchSales();
  };

  const handleDelete = async (saleId) => {
    setDeletingId(saleId);
    try {
      await salesApi.deleteSale(activeBusiness.id, saleId);
      showToast('Sales record deleted');
      if (editingSale?.id === saleId) {
        setEditingSale(null);
      }
      await fetchSales();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const clearFilters = () => {
    setFilters({
      search: '',
      startDate: '',
      endDate: '',
      category: '',
      channel: '',
      page: 1
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales Management"
        description={`Log, edit, filter, and import sales transactions for ${activeBusiness.name}.`}
        actions={
          <>
            <button
              type="button"
              onClick={() => setShowImportModal(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <FileUp className="h-4 w-4 text-brand-600" />
              Bulk Import CSV / JSON
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingSale(null);
                setShowForm((prev) => !prev);
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-4 w-4 text-brand-600" />
              {showForm ? 'Hide Entry Form' : 'New Sale'}
            </button>
            <Link
              to="/sales/analytics"
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              <BarChart3 className="h-4 w-4" />
              View Sales Analytics
            </Link>
          </>
        }
      />

      {(showForm || editingSale) && (
        <Card
          title={editingSale ? `Edit Sale #${editingSale.id}` : 'Add Sales Record'}
          subtitle="Revenue automatically defaults to quantity × unit price unless overridden."
        >
          <SalesEntryForm
            initialValues={editingSale}
            currency={activeBusiness.currency}
            onSubmit={handleCreateOrUpdate}
            onCancel={editingSale ? () => setEditingSale(null) : undefined}
          />
        </Card>
      )}

      <Card
        title="Sales Ledger"
        subtitle={`${formatNumber(salesData.pagination?.totalItems || 0)} matching record(s)`}
      >
        <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value, page: 1 }))}
              placeholder="Search product, category, notes..."
              className={`${inputClassName} pl-9`}
            />
          </div>
          <input
            type="date"
            aria-label="Filter start date"
            value={filters.startDate}
            onChange={(e) => setFilters((p) => ({ ...p, startDate: e.target.value, page: 1 }))}
            className={inputClassName}
          />
          <input
            type="date"
            aria-label="Filter end date"
            value={filters.endDate}
            onChange={(e) => setFilters((p) => ({ ...p, endDate: e.target.value, page: 1 }))}
            className={inputClassName}
          />
          <select
            aria-label="Filter channel"
            value={filters.channel}
            onChange={(e) => setFilters((p) => ({ ...p, channel: e.target.value, page: 1 }))}
            className={inputClassName}
          >
            <option value="">All Channels</option>
            <option value="in_store">In-Store</option>
            <option value="whatsapp_manual">WhatsApp (Manual)</option>
            <option value="instagram_manual">Instagram (Manual)</option>
            <option value="website">Website</option>
            <option value="other">Other</option>
          </select>
          <button
            type="button"
            onClick={clearFilters}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            Reset Filters
          </button>
        </div>

        <ErrorBanner error={error} onRetry={fetchSales} />

        {loading ? (
          <LoadingSpinner label="Loading sales records..." />
        ) : salesData.items.length === 0 ? (
          <EmptyState
            icon={BarChart3}
            title="No sales records found"
            description="Add a sale above or bulk import CSV/JSON records to start tracking revenue and trends."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Channel</th>
                    <th className="px-4 py-3 text-right">Units</th>
                    <th className="px-4 py-3 text-right">Orders</th>
                    <th className="px-4 py-3 text-right">Unit Price</th>
                    <th className="px-4 py-3 text-right">Revenue</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {salesData.items.map((sale) => (
                    <tr key={sale.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600">
                        {sale.saleDate}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{sale.productName}</div>
                        {sale.notes && <div className="text-xs text-slate-500">{sale.notes}</div>}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{sale.category || '—'}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          {formatChannel(sale.channel)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-slate-700">
                        {formatNumber(sale.quantity)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-700">
                        {formatNumber(sale.ordersCount)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-700">
                        {formatCurrency(sale.unitPrice, activeBusiness.currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">
                        {formatCurrency(sale.revenue, activeBusiness.currency)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSale(sale);
                              setShowForm(true);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600"
                            aria-label={`Edit sale ${sale.productName}`}
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === sale.id}
                            onClick={() => handleDelete(sale.id)}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                            aria-label={`Delete sale ${sale.productName}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {salesData.pagination.totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-sm text-slate-600">
                <span>
                  Page {salesData.pagination.page} of {salesData.pagination.totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={salesData.pagination.page <= 1}
                    onClick={() => setFilters((p) => ({ ...p, page: p.page - 1 }))}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 disabled:opacity-50"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={salesData.pagination.page >= salesData.pagination.totalPages}
                    onClick={() => setFilters((p) => ({ ...p, page: p.page + 1 }))}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 disabled:opacity-50"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      {showImportModal && (
        <SalesCsvUpload
          onImport={handleImport}
          onClose={() => setShowImportModal(false)}
        />
      )}
    </div>
  );
}
