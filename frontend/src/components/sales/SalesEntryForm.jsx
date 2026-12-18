import React, { useEffect, useState } from 'react';
import { Save, X } from 'lucide-react';
import { FormField, inputClassName } from '../common/FormField';
import { ErrorBanner } from '../common/ErrorBanner';
import { formatCurrency } from '../../utils/formatters';

const DEFAULT_FORM = {
  saleDate: new Date().toISOString().slice(0, 10),
  productName: '',
  category: '',
  channel: 'in_store',
  quantity: '1',
  ordersCount: '1',
  unitPrice: '',
  revenue: '',
  notes: ''
};

export function SalesEntryForm({ initialValues, currency = 'USD', onSubmit, onCancel }) {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (initialValues) {
      setForm({
        saleDate: initialValues.saleDate || new Date().toISOString().slice(0, 10),
        productName: initialValues.productName || '',
        category: initialValues.category || '',
        channel: initialValues.channel || 'in_store',
        quantity: String(initialValues.quantity ?? 1),
        ordersCount: String(initialValues.ordersCount ?? 1),
        unitPrice: String(initialValues.unitPrice ?? ''),
        revenue: initialValues.revenue !== undefined ? String(initialValues.revenue) : '',
        notes: initialValues.notes || ''
      });
    } else {
      setForm(DEFAULT_FORM);
    }
  }, [initialValues]);

  const qtyNum = Number(form.quantity || 0);
  const priceNum = Number(form.unitPrice || 0);
  const computedRevenue =
    form.revenue !== '' ? Number(form.revenue) : Math.max(0, qtyNum * priceNum);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const payload = {
      saleDate: form.saleDate,
      productName: form.productName.trim(),
      category: form.category.trim() || null,
      channel: form.channel,
      quantity: Number(form.quantity),
      ordersCount: Number(form.ordersCount || 1),
      unitPrice: Number(form.unitPrice),
      ...(form.revenue !== '' ? { revenue: Number(form.revenue) } : {}),
      notes: form.notes.trim() || null
    };

    try {
      await onSubmit(payload);
      if (!initialValues) {
        setForm({ ...DEFAULT_FORM, saleDate: form.saleDate });
      }
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <ErrorBanner error={error} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <FormField label="Sale Date" htmlFor="sale-date" required>
          <input
            id="sale-date"
            type="date"
            required
            value={form.saleDate}
            onChange={handleChange('saleDate')}
            className={inputClassName}
          />
        </FormField>

        <FormField label="Product / Service" htmlFor="sale-product" required>
          <input
            id="sale-product"
            type="text"
            required
            value={form.productName}
            onChange={handleChange('productName')}
            placeholder="Iced Matcha Latte"
            className={inputClassName}
          />
        </FormField>

        <FormField label="Category" htmlFor="sale-category">
          <input
            id="sale-category"
            type="text"
            value={form.category}
            onChange={handleChange('category')}
            placeholder="Beverages"
            className={inputClassName}
          />
        </FormField>

        <FormField label="Channel" htmlFor="sale-channel" required>
          <select
            id="sale-channel"
            value={form.channel}
            onChange={handleChange('channel')}
            className={inputClassName}
          >
            <option value="in_store">In-Store</option>
            <option value="whatsapp_manual">WhatsApp (Manual)</option>
            <option value="instagram_manual">Instagram (Manual)</option>
            <option value="website">Website</option>
            <option value="other">Other</option>
          </select>
        </FormField>

        <FormField label="Units Sold (Qty)" htmlFor="sale-qty" required>
          <input
            id="sale-qty"
            type="number"
            min="1"
            step="1"
            required
            value={form.quantity}
            onChange={handleChange('quantity')}
            className={inputClassName}
          />
        </FormField>

        <FormField label="Orders Count" htmlFor="sale-orders" required>
          <input
            id="sale-orders"
            type="number"
            min="1"
            step="1"
            required
            value={form.ordersCount}
            onChange={handleChange('ordersCount')}
            className={inputClassName}
          />
        </FormField>

        <FormField label={`Unit Price (${currency})`} htmlFor="sale-price" required>
          <input
            id="sale-price"
            type="number"
            min="0"
            step="0.01"
            required
            value={form.unitPrice}
            onChange={handleChange('unitPrice')}
            placeholder="5.50"
            className={inputClassName}
          />
        </FormField>

        <FormField
          label={`Revenue Override (${currency})`}
          htmlFor="sale-revenue"
          hint={`Auto: ${formatCurrency(computedRevenue, currency)}`}
        >
          <input
            id="sale-revenue"
            type="number"
            min="0"
            step="0.01"
            value={form.revenue}
            onChange={handleChange('revenue')}
            placeholder="Optional"
            className={inputClassName}
          />
        </FormField>
      </div>

      <FormField label="Notes" htmlFor="sale-notes">
        <input
          id="sale-notes"
          type="text"
          value={form.notes}
          onChange={handleChange('notes')}
          placeholder="Optional promo or register notes"
          className={inputClassName}
        />
      </FormField>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <X className="h-4 w-4" />
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          {submitting ? 'Saving...' : initialValues ? 'Update Sale' : 'Add Sales Record'}
        </button>
      </div>
    </form>
  );
}
