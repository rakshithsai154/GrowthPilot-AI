import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BrainCircuit, Building2, PlusCircle, Search, Sparkles } from 'lucide-react';
import { useBusiness } from '../context/BusinessContext';
import * as memoryApi from '../api/memoryApi';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { MemoryTimeline } from '../components/memory/MemoryTimeline';
import { FormField, inputClassName } from '../components/common/FormField';

export default function HindsightMemoryPage() {
  const { activeBusiness, showToast } = useBusiness();

  const [logsData, setLogsData] = useState({ bankId: '', configured: false, logs: [] });
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [error, setError] = useState(null);

  const [retainContent, setRetainContent] = useState('');
  const [retainTags, setRetainTags] = useState('manual_note');
  const [retaining, setRetaining] = useState(false);

  const [recallQuery, setRecallQuery] = useState('');
  const [recalling, setRecalling] = useState(false);
  const [recallResult, setRecallResult] = useState(null);

  const [reflectQuery, setReflectQuery] = useState(
    'Which promotional channels, poster styles, and offer structures produced the best ROI?'
  );
  const [reflecting, setReflecting] = useState(false);
  const [reflectResult, setReflectResult] = useState(null);

  const loadLogs = useCallback(async () => {
    if (!activeBusiness) return;
    setLoadingLogs(true);
    setError(null);
    try {
      const data = await memoryApi.getMemoryLogs(activeBusiness.id, { limit: 30 });
      setLogsData(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoadingLogs(false);
    }
  }, [activeBusiness]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  if (!activeBusiness) {
    return (
      <EmptyState
        icon={Building2}
        title="Select or create a business first"
        description="Each business has its own isolated Hindsight memory bank."
        action={
          <Link
            to="/profile"
            className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Go to Business Profile
          </Link>
        }
      />
    );
  }

  const handleRetain = async (e) => {
    e.preventDefault();
    setRetaining(true);
    try {
      const tags = retainTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await memoryApi.retainMemory(activeBusiness.id, {
        sourceType: 'manual_note',
        content: retainContent.trim(),
        tags
      });
      showToast(
        res.retained
          ? 'Memory retained in Hindsight!'
          : 'Hindsight unreachable/unconfigured — saved locally in sync audit log',
        res.retained ? 'success' : 'error'
      );
      setRetainContent('');
      await loadLogs();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRetaining(false);
    }
  };

  const handleRecall = async (e) => {
    e.preventDefault();
    setRecalling(true);
    try {
      const res = await memoryApi.recallMemories(activeBusiness.id, {
        query: recallQuery.trim(),
        limit: 5
      });
      setRecallResult(res);
      await loadLogs();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRecalling(false);
    }
  };

  const handleReflect = async (e) => {
    e.preventDefault();
    setReflecting(true);
    try {
      const res = await memoryApi.reflectMemories(activeBusiness.id, {
        query: reflectQuery.trim()
      });
      setReflectResult(res);
      await loadLogs();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setReflecting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hindsight Memory"
        description={`Isolated long-term campaign memory bank (${activeBusiness.hindsightBankId}) for ${activeBusiness.name}.`}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs">
        <div className="flex items-center gap-2 text-slate-700">
          <BrainCircuit className="h-4 w-4 text-brand-600" />
          <span>
            Isolated Bank ID: <code className="font-mono font-semibold">{activeBusiness.hindsightBankId}</code>
          </span>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 font-semibold ${
            logsData.configured
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-amber-50 text-amber-700'
          }`}
        >
          {logsData.configured
            ? 'Hindsight API URL Configured'
            : 'Hindsight API Unconfigured — SQLite Fallback Active'}
        </span>
      </div>

      <ErrorBanner error={error} onRetry={loadLogs} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="Reflect on Marketing History"
          subtitle="Synthesize reusable lessons across past campaigns"
        >
          <form onSubmit={handleReflect} className="space-y-3">
            <FormField label="Strategic Question" htmlFor="mem-reflect">
              <textarea
                id="mem-reflect"
                rows={2}
                required
                value={reflectQuery}
                onChange={(e) => setReflectQuery(e.target.value)}
                className={inputClassName}
              />
            </FormField>
            <button
              type="submit"
              disabled={reflecting}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              {reflecting ? 'Reflecting...' : 'Reflect on Past Outcomes'}
            </button>
          </form>

          {reflectResult && (
            <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">Synthesized Takeaways</span>
                <span
                  className={`rounded-full px-2 py-0.5 font-medium ${
                    reflectResult.fallbackUsed
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  Source: {reflectResult.source}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-slate-700">{reflectResult.answer}</p>
              {reflectResult.supportingEvidence?.length > 0 && (
                <div className="space-y-1.5 border-t border-slate-200 pt-2">
                  <p className="text-xs font-semibold text-slate-600">Supporting Evidence:</p>
                  {reflectResult.supportingEvidence.map((ev, i) => (
                    <p key={i} className="text-xs text-slate-600">
                      • {ev.text}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}
        </Card>

        <Card
          title="Recall Past Learnings"
          subtitle="Search stored campaign results and observations"
        >
          <form onSubmit={handleRecall} className="space-y-3">
            <FormField label="Search Query" htmlFor="mem-recall">
              <input
                id="mem-recall"
                type="text"
                required
                value={recallQuery}
                onChange={(e) => setRecallQuery(e.target.value)}
                placeholder="e.g. WhatsApp VIP holiday gift box conversion"
                className={inputClassName}
              />
            </FormField>
            <button
              type="submit"
              disabled={recalling}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <Search className="h-4 w-4 text-brand-600" />
              {recalling ? 'Searching...' : 'Recall Memories'}
            </button>
          </form>

          {recallResult && (
            <div className="mt-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">
                  Found {recallResult.memories?.length || 0} memory item(s)
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 font-medium ${
                    recallResult.fallbackUsed
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  Source: {recallResult.source}
                </span>
              </div>
              {recallResult.memories?.length === 0 ? (
                <p className="text-xs text-slate-500">No matching memories found.</p>
              ) : (
                recallResult.memories.map((m, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700"
                  >
                    <p>{m.text}</p>
                    <span className="mt-1 inline-block text-[11px] text-slate-400">
                      {m.category} • relevance {m.relevanceScore}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </Card>
      </div>

      <Card
        title="Retain Manual Business Learning"
        subtitle="Store an explicit marketing lesson or customer observation in this business bank"
      >
        <form onSubmit={handleRetain} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="sm:col-span-3">
              <input
                type="text"
                required
                value={retainContent}
                onChange={(e) => setRetainContent(e.target.value)}
                placeholder="e.g. Afternoon 2-5 PM Matcha + Croissant bundle drove 22% higher weekday traffic."
                className={inputClassName}
              />
            </div>
            <input
              type="text"
              value={retainTags}
              onChange={(e) => setRetainTags(e.target.value)}
              placeholder="Tags (comma-separated)"
              className={inputClassName}
            />
          </div>
          <button
            type="submit"
            disabled={retaining}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            <PlusCircle className="h-4 w-4" />
            {retaining ? 'Retaining...' : 'Retain Lesson'}
          </button>
        </form>
      </Card>

      <Card title="Memory Sync & Audit Timeline" subtitle="Every retain, recall, and reflect operation">
        {loadingLogs ? (
          <LoadingSpinner label="Loading memory audit logs..." />
        ) : (
          <MemoryTimeline logs={logsData.logs} />
        )}
      </Card>
    </div>
  );
}
