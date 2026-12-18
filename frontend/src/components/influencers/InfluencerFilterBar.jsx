import React from 'react';
import { Search } from 'lucide-react';
import { inputClassName } from '../common/FormField';

export function InfluencerFilterBar({ filters, onChange, onReset }) {
  const update = (field) => (e) => onChange({ ...filters, [field]: e.target.value, page: 1 });

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={filters.search}
          onChange={update('search')}
          placeholder="Search name, handle, bio..."
          className={`${inputClassName} pl-9`}
        />
      </div>

      <input
        type="text"
        value={filters.location}
        onChange={update('location')}
        placeholder="Location (e.g. Austin)"
        className={inputClassName}
      />

      <input
        type="text"
        value={filters.category}
        onChange={update('category')}
        placeholder="Niche / Category (e.g. Food)"
        className={inputClassName}
      />

      <select
        aria-label="Filter platform"
        value={filters.platform}
        onChange={update('platform')}
        className={inputClassName}
      >
        <option value="">All Platforms</option>
        <option value="instagram">Instagram</option>
        <option value="tiktok">TikTok</option>
        <option value="youtube">YouTube</option>
        <option value="multi">Multi-Platform</option>
      </select>

      <input
        type="number"
        min="0"
        value={filters.minFollowers}
        onChange={update('minFollowers')}
        placeholder="Min Followers"
        className={inputClassName}
      />

      <input
        type="number"
        min="0"
        step="0.1"
        value={filters.minEngagement}
        onChange={update('minEngagement')}
        placeholder="Min Engagement %"
        className={inputClassName}
      />

      <input
        type="number"
        min="0"
        value={filters.maxBudget}
        onChange={update('maxBudget')}
        placeholder="Max Budget ($)"
        className={inputClassName}
      />

      <div className="flex gap-2">
        <input
          type="text"
          value={filters.audienceRelevance}
          onChange={update('audienceRelevance')}
          placeholder="Audience age/relevance"
          className={inputClassName}
        />
        <button
          type="button"
          onClick={onReset}
          className="shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          Reset
        </button>
      </div>
    </div>
  );
}
