import React, { useState } from 'react';
import { FileUp, Upload, X } from 'lucide-react';
import { ErrorBanner } from '../common/ErrorBanner';

const SAMPLE_CSV = `saleDate,productName,category,channel,quantity,ordersCount,unitPrice,notes
2026-12-12,Iced Matcha Latte,Beverages,in_store,38,32,5.50,Weekend morning rush
2026-12-13,Sourdough Croissant,Bakery,in_store,54,41,4.80,Fresh batch sold out
2026-12-14,Holiday Pastry Gift Box,Gift Boxes,whatsapp_manual,10,9,45.00,VIP WhatsApp pre-orders`;

export function SalesCsvUpload({ onImport, onClose }) {
  const [format, setFormat] = useState('csv');
  const [rawText, setRawText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const handleFilePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawText(text);
    if (file.name.toLowerCase().endsWith('.json')) {
      setFormat('json');
    } else {
      setFormat('csv');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (format === 'csv') {
        await onImport({ format: 'csv', csvText: rawText });
      } else {
        let parsed;
        try {
          parsed = JSON.parse(rawText);
        } catch {
          throw new Error('Invalid JSON syntax. Provide a JSON array of sales records.');
        }
        const records = Array.isArray(parsed) ? parsed : parsed.records;
        if (!Array.isArray(records)) {
          throw new Error('JSON must be an array of records or an object with a "records" array.');
        }
        await onImport({ format: 'json', records });
      }
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <FileUp className="h-5 w-5 text-brand-600" />
            <h2 className="text-lg font-semibold text-slate-900">Bulk Import Sales</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <ErrorBanner error={error} />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFormat('csv')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  format === 'csv'
                    ? 'bg-brand-600 text-white'
                    : 'border border-slate-300 bg-white text-slate-700'
                }`}
              >
                CSV Format
              </button>
              <button
                type="button"
                onClick={() => setFormat('json')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  format === 'json'
                    ? 'bg-brand-600 text-white'
                    : 'border border-slate-300 bg-white text-slate-700'
                }`}
              >
                JSON Format
              </button>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setFormat('csv');
                  setRawText(SAMPLE_CSV);
                }}
                className="text-xs font-medium text-brand-600 hover:text-brand-700"
              >
                Load Sample CSV
              </button>
              <label className="cursor-pointer rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100">
                Choose File
                <input
                  type="file"
                  accept=".csv,.json,text/csv,application/json"
                  onChange={handleFilePick}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <textarea
            rows={9}
            required
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder={
              format === 'csv'
                ? 'saleDate,productName,category,channel,quantity,ordersCount,unitPrice,notes\n2026-12-17,Iced Matcha Latte,Beverages,in_store,42,35,5.50,Promo'
                : '[{"saleDate":"2026-12-17","productName":"Iced Matcha Latte","quantity":42,"unitPrice":5.5}]'
            }
            className="w-full rounded-lg border border-slate-300 p-3 font-mono text-xs text-slate-800 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />

          <p className="text-xs text-slate-500">
            Required columns: <code className="font-mono">saleDate</code> (YYYY-MM-DD),{' '}
            <code className="font-mono">productName</code>, <code className="font-mono">quantity</code>,{' '}
            <code className="font-mono">unitPrice</code>. Imported inside a single atomic transaction.
          </p>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              <Upload className="h-4 w-4" />
              {submitting ? 'Importing...' : 'Import Records'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
