import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart2,
  Building2,
  DollarSign,
  Edit2,
  Eye,
  PlusCircle,
  ShoppingBag,
  TrendingUp
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import { useBusiness } from '../context/BusinessContext';
import * as campaignApi from '../api/campaignApi';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/common/Card';
import { StatTile } from '../components/common/StatTile';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { CampaignResultModal } from '../components/campaigns/CampaignResultModal';
import { inputClassName } from '../components/common/FormField';
import { formatCurrency, formatNumber } from '../utils/formatters';

export default function CampaignPerformancePage() {
  const { activeBusiness, showToast } = useBusiness();

  const [campaigns, setCampaigns] = useState([]);
  const [selectedCampaignId, setSelectedCampaignId] = useState('');
  const [resultsData, setResultsData] = useState(null);
  const [allCampaignTotals, setAllCampaignTotals] = useState([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingResult, setEditingResult] = useState(null);

  const loadPerformance = useCallback(async () => {
    if (!activeBusiness) return;
    setLoading(true);
    setError(null);
    try {
      const campRes = await campaignApi.listCampaigns(activeBusiness.id, { limit: 50 });
      const list = campRes.items || [];
      setCampaigns(list);

      if (list.length === 0) {
        setAllCampaignTotals([]);
        setResultsData(null);
        return;
      }

      const activeId =
        selectedCampaignId && list.some((c) => String(c.id) === String(selectedCampaignId))
          ? selectedCampaignId
          : String(list[0].id);

      if (!selectedCampaignId) {
        setSelectedCampaignId(activeId);
      }

      const perCampaign = await Promise.all(
        list.slice(0, 12).map(async (c) => {
          const r = await campaignApi.getCampaignResults(activeBusiness.id, c.id);
          return {
            campaignId: c.id,
            title: c.title,
            ...r.totals,
            results: r.results
          };
        })
      );

      setAllCampaignTotals(perCampaign);
      const selectedSummary = perCampaign.find((p) => String(p.campaignId) === String(activeId));
      setResultsData(selectedSummary || perCampaign[0]);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [activeBusiness, selectedCampaignId]);

  useEffect(() => {
    loadPerformance();
  }, [loadPerformance]);

  if (!activeBusiness) {
    return (
      <EmptyState
        icon={Building2}
        title="Select or create a business first"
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

  const handleSaveResult = async (payload) => {
    if (!selectedCampaignId) return;
    let res;
    if (editingResult) {
      res = await campaignApi.updateCampaignResult(
        activeBusiness.id,
        selectedCampaignId,
        editingResult.id,
        payload
      );
      showToast(
        res.memorySync?.retained
          ? 'Campaign result updated & retained in Hindsight'
          : 'Campaign result updated (Hindsight offline/skipped)'
      );
    } else {
      res = await campaignApi.logCampaignResult(activeBusiness.id, selectedCampaignId, payload);
      showToast(
        res.memorySync?.retained
          ? 'Campaign result logged & retained in Hindsight'
          : 'Campaign result logged locally (Hindsight offline/skipped)'
      );
    }
    setEditingResult(null);
    await loadPerformance();
  };

  const currency = activeBusiness.currency;
  const selectedCamp = campaigns.find((c) => String(c.id) === String(selectedCampaignId));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campaign Performance"
        description="Track manually entered reach, impressions, clicks, orders, revenue, and ROI across campaigns."
        actions={
          campaigns.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setEditingResult(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              <PlusCircle className="h-4 w-4" />
              Log Campaign Results
            </button>
          )
        }
      />

      <ErrorBanner error={error} onRetry={loadPerformance} />

      {loading && !resultsData ? (
        <LoadingSpinner label="Loading campaign performance..." />
      ) : campaigns.length === 0 ? (
        <EmptyState
          icon={BarChart2}
          title="No campaigns to track yet"
          description="Create a campaign first, publish manually on Instagram or WhatsApp, and log your observed performance here."
          action={
            <Link
              to="/campaigns"
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Go to Campaign Generator
            </Link>
          }
        />
      ) : (
        <>
          <Card
            title="Select Campaign"
            action={
              <select
                aria-label="Select campaign"
                value={selectedCampaignId}
                onChange={(e) => setSelectedCampaignId(e.target.value)}
                className={`${inputClassName} w-72`}
              >
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            }
          >
            {resultsData && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatTile
                  label="Attributed Revenue"
                  value={formatCurrency(resultsData.revenue, currency)}
                  subtext={`Spend: ${formatCurrency(resultsData.campaignCost, currency)}`}
                  icon={DollarSign}
                />
                <StatTile
                  label="ROI"
                  value={`${Number(resultsData.roiPercentage || 0).toFixed(1)}%`}
                  subtext="Manually logged return"
                  icon={TrendingUp}
                />
                <StatTile
                  label="Orders & Enquiries"
                  value={`${formatNumber(resultsData.orders)} / ${formatNumber(resultsData.enquiries)}`}
                  subtext={`${formatNumber(resultsData.clicks)} clicks`}
                  icon={ShoppingBag}
                />
                <StatTile
                  label="Reach & Views"
                  value={`${formatNumber(resultsData.reach)} / ${formatNumber(resultsData.views)}`}
                  subtext="Manually entered metrics"
                  icon={Eye}
                />
              </div>
            )}
          </Card>

          {allCampaignTotals.some((c) => c.revenue > 0 || c.campaignCost > 0) && (
            <Card title="Campaign Revenue vs. Spend Comparison" subtitle="Across logged campaigns">
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={allCampaignTotals.map((c) => ({
                      name: c.title.length > 22 ? `${c.title.slice(0, 20)}...` : c.title,
                      Revenue: c.revenue,
                      Spend: c.campaignCost
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                    <Tooltip formatter={(val) => formatCurrency(val, currency)} />
                    <Legend />
                    <Bar dataKey="Revenue" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Spend" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}

          <Card
            title={`Logged Result Entries — ${selectedCamp?.title || ''}`}
            subtitle="All metrics are manually entered; no external social analytics APIs are accessed."
          >
            {!resultsData || resultsData.results.length === 0 ? (
              <p className="text-sm text-slate-500">
                No manual result entries logged for this campaign yet. Click &ldquo;Log Campaign
                Results&rdquo; to record outcomes and feed Hindsight Memory.
              </p>
            ) : (
              <div className="space-y-3">
                {resultsData.results.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 text-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-slate-700">
                          {r.channelUsed}
                        </span>
                        {r.reportedPeriod && (
                          <span className="text-xs text-slate-500">{r.reportedPeriod}</span>
                        )}
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            r.hindsightRetained
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {r.hindsightRetained
                            ? 'Retained in Hindsight'
                            : 'Local Only (Pending Hindsight)'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingResult(r);
                          setModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                        Edit
                      </button>
                    </div>

                    <div className="mt-3 grid gap-2 text-xs text-slate-600 sm:grid-cols-6">
                      <div>
                        Revenue:{' '}
                        <strong className="text-slate-900">
                          {formatCurrency(r.revenue, currency)}
                        </strong>
                      </div>
                      <div>
                        Spend:{' '}
                        <strong className="text-slate-900">
                          {formatCurrency(r.campaignCost, currency)}
                        </strong>
                      </div>
                      <div>
                        ROI:{' '}
                        <strong className="text-emerald-700">
                          {r.roiPercentage !== null ? `${r.roiPercentage}%` : 'N/A'}
                        </strong>
                      </div>
                      <div>
                        Orders: <strong className="text-slate-900">{r.orders}</strong>
                      </div>
                      <div>
                        Reach/Views:{' '}
                        <strong className="text-slate-900">
                          {r.reach}/{r.views}
                        </strong>
                      </div>
                      <div>
                        Clicks/Leads:{' '}
                        <strong className="text-slate-900">
                          {r.clicks}/{r.enquiries}
                        </strong>
                      </div>
                    </div>

                    {r.qualitativeNotes && (
                      <p className="mt-2.5 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700">
                        {r.qualitativeNotes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}

      {modalOpen && (
        <CampaignResultModal
          campaignTitle={selectedCamp?.title}
          currency={currency}
          initialValues={editingResult}
          onSave={handleSaveResult}
          onClose={() => {
            setModalOpen(false);
            setEditingResult(null);
          }}
        />
      )}
    </div>
  );
}
