import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  Settings,
  Sparkles,
  X,
  Receipt,
  BarChart3,
  Lightbulb,
  Users,
  BookmarkCheck,
  Handshake,
  Megaphone,
  Instagram,
  MessageCircle,
  ImagePlus,
  Images,
  BarChart2,
  BrainCircuit
} from 'lucide-react';

const NAV_SECTIONS = [
  {
    label: 'Workspace',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/profile', label: 'Business Profile', icon: Building2 }
    ]
  },
  {
    label: 'Sales & Analytics',
    items: [
      { to: '/sales', label: 'Sales Management', icon: Receipt, end: true },
      { to: '/sales/analytics', label: 'Sales Analytics', icon: BarChart3 },
      { to: '/insights', label: 'AI Business Insights', icon: Lightbulb }
    ]
  },
  {
    label: 'Influencers',
    items: [
      { to: '/influencers', label: 'Influencer Discovery', icon: Users, end: true },
      { to: '/influencers/shortlist', label: 'Influencer Shortlist', icon: BookmarkCheck },
      { to: '/influencers/negotiation', label: 'Negotiation Suggestions', icon: Handshake }
    ]
  },
  {
    label: 'Campaigns & Copy',
    items: [
      { to: '/campaigns', label: 'Campaign Generator', icon: Megaphone, end: true },
      { to: '/content/instagram', label: 'Instagram Content', icon: Instagram },
      { to: '/content/whatsapp', label: 'WhatsApp Content', icon: MessageCircle },
      { to: '/posters/generate', label: 'Poster Generator', icon: ImagePlus },
      { to: '/posters', label: 'Poster Gallery', icon: Images, end: true },
      { to: '/performance', label: 'Campaign Performance', icon: BarChart2 }
    ]
  },
  {
    label: 'Intelligence & Memory',
    items: [{ to: '/memory', label: 'Hindsight Memory', icon: BrainCircuit }]
  },
  {
    label: 'System',
    items: [{ to: '/settings', label: 'Settings', icon: Settings }]
  }
];

export function Sidebar({ open, onClose }) {
  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-sm font-bold tracking-tight text-slate-900">
                GrowthPilot AI
              </span>
              <span className="block text-[11px] font-medium text-slate-500">
                Marketing Studio
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          {NAV_SECTIONS.map((section) => (
            <div key={section.label}>
              <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {section.label}
              </p>
              <div className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={onClose}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-brand-50 text-brand-700'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
            <p className="font-semibold text-slate-800">Manual Publishing Mode</p>
            <p className="mt-0.5 text-slate-500">
              Review, download &amp; copy assets before posting.
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}
