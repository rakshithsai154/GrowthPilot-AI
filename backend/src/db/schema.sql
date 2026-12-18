PRAGMA foreign_keys = ON;

-- 1. Users (Authentication & Token Invalidation)
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  token_version INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- 2. Business Profiles
CREATE TABLE IF NOT EXISTS businesses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  industry TEXT NOT NULL,
  description TEXT,
  target_audience TEXT,
  location TEXT,
  brand_tone TEXT NOT NULL DEFAULT 'friendly',
  currency TEXT NOT NULL DEFAULT 'USD',
  monthly_marketing_budget REAL NOT NULL DEFAULT 0,
  contact_email TEXT,
  contact_phone TEXT,
  instagram_handle TEXT,
  whatsapp_business_number TEXT,
  hindsight_bank_id TEXT UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_businesses_user ON businesses(user_id);

-- 3. Sales Records
CREATE TABLE IF NOT EXISTS sales_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id INTEGER NOT NULL,
  sale_date TEXT NOT NULL,
  product_name TEXT NOT NULL,
  category TEXT,
  channel TEXT NOT NULL DEFAULT 'in_store',
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  orders_count INTEGER NOT NULL DEFAULT 1 CHECK (orders_count > 0),
  unit_price REAL NOT NULL CHECK (unit_price >= 0),
  total_amount REAL NOT NULL CHECK (total_amount >= 0),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_sales_business_date ON sales_records(business_id, sale_date);
CREATE INDEX IF NOT EXISTS idx_sales_business_category ON sales_records(business_id, category);
CREATE INDEX IF NOT EXISTS idx_sales_business_channel ON sales_records(business_id, channel);

-- 4. AI Business Insights
CREATE TABLE IF NOT EXISTS business_insights (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id INTEGER NOT NULL,
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL,
  focus_area TEXT,
  metrics_snapshot_json TEXT NOT NULL,
  summary TEXT NOT NULL,
  recommendations_json TEXT NOT NULL,
  risks_json TEXT NOT NULL,
  analysis_payload_json TEXT NOT NULL,
  hindsight_used INTEGER NOT NULL DEFAULT 0,
  model_name TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_insights_business_created ON business_insights(business_id, created_at DESC);

-- 5. Curated Sample Influencer Dataset
CREATE TABLE IF NOT EXISTS influencers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  handle TEXT NOT NULL UNIQUE,
  platform TEXT NOT NULL CHECK (platform IN ('instagram', 'youtube', 'tiktok', 'multi')),
  niche TEXT NOT NULL,
  location TEXT NOT NULL,
  followers_count INTEGER NOT NULL CHECK (followers_count >= 0),
  avg_views INTEGER NOT NULL DEFAULT 0,
  engagement_rate REAL NOT NULL CHECK (engagement_rate >= 0),
  audience_age_group TEXT,
  audience_gender_split TEXT,
  estimated_min_rate REAL NOT NULL,
  estimated_max_rate REAL NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  past_brand_categories_json TEXT NOT NULL DEFAULT '[]',
  contact_info TEXT,
  bio_summary TEXT,
  is_sample INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_influencers_niche_loc ON influencers(niche, location);
CREATE INDEX IF NOT EXISTS idx_influencers_followers ON influencers(followers_count);

-- 6. Marketing Campaigns (Manual Workflow Only)
CREATE TABLE IF NOT EXISTS campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  goal TEXT NOT NULL,
  target_product TEXT,
  target_audience TEXT,
  offer_details TEXT,
  budget REAL NOT NULL DEFAULT 0,
  target_channels_json TEXT NOT NULL,
  strategy_summary TEXT,
  poster_prompt_brief TEXT,
  hindsight_context_used TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'assets_ready', 'manually_published', 'completed', 'archived')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_campaigns_business_status ON campaigns(business_id, status);

-- 7. Influencer Recommendations & Shortlist Plans
CREATE TABLE IF NOT EXISTS influencer_recommendations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id INTEGER NOT NULL,
  influencer_id INTEGER NOT NULL,
  campaign_id INTEGER,
  match_score REAL NOT NULL,
  fit_reason TEXT NOT NULL,
  estimated_fair_price REAL NOT NULL,
  recommended_offer_min REAL NOT NULL,
  recommended_offer_max REAL NOT NULL,
  negotiation_points_json TEXT NOT NULL,
  outreach_draft TEXT,
  status TEXT NOT NULL DEFAULT 'shortlisted' CHECK (status IN ('shortlisted', 'contacted_manually', 'agreed', 'declined')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  FOREIGN KEY (influencer_id) REFERENCES influencers(id) ON DELETE CASCADE,
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_inf_recs_business ON influencer_recommendations(business_id, status);

-- 8. Generated Instagram & WhatsApp Content
CREATE TABLE IF NOT EXISTS campaign_contents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('instagram', 'whatsapp')),
  variant_name TEXT NOT NULL,
  headline TEXT,
  body_text TEXT NOT NULL,
  hashtags_json TEXT NOT NULL DEFAULT '[]',
  call_to_action TEXT,
  tone TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_contents_campaign_channel ON campaign_contents(campaign_id, channel);

-- 9. Promotional Posters
CREATE TABLE IF NOT EXISTS posters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id INTEGER NOT NULL,
  campaign_id INTEGER,
  title TEXT NOT NULL,
  prompt_used TEXT NOT NULL,
  aspect_ratio TEXT NOT NULL DEFAULT '1:1',
  style_preset TEXT,
  image_provider TEXT NOT NULL,
  file_path TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'image/png',
  download_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_posters_business_campaign ON posters(business_id, campaign_id);

-- 10. Campaign Results (Manually Entered)
CREATE TABLE IF NOT EXISTS campaign_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER NOT NULL,
  business_id INTEGER NOT NULL,
  channel_used TEXT NOT NULL CHECK (channel_used IN ('instagram', 'whatsapp', 'both', 'influencer')),
  reach INTEGER NOT NULL DEFAULT 0,
  views INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  enquiries INTEGER NOT NULL DEFAULT 0,
  likes INTEGER NOT NULL DEFAULT 0,
  comments INTEGER NOT NULL DEFAULT 0,
  shares INTEGER NOT NULL DEFAULT 0,
  orders INTEGER NOT NULL DEFAULT 0,
  revenue REAL NOT NULL DEFAULT 0,
  campaign_cost REAL NOT NULL DEFAULT 0,
  roi_percentage REAL,
  qualitative_notes TEXT,
  reported_period TEXT,
  hindsight_retained INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_results_business_campaign ON campaign_results(business_id, campaign_id);

-- 11. Hindsight Memory Sync & Audit Log
CREATE TABLE IF NOT EXISTS hindsight_sync_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id INTEGER NOT NULL,
  operation TEXT NOT NULL CHECK (operation IN ('retain', 'recall', 'reflect')),
  source_type TEXT NOT NULL,
  source_id INTEGER,
  bank_id TEXT NOT NULL,
  payload_summary TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('success', 'failed', 'skipped_offline')),
  error_message TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_hindsight_logs_business ON hindsight_sync_logs(business_id, created_at DESC);
