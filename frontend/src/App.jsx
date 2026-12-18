import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { BusinessProvider } from './context/BusinessContext';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { AppLayout } from './components/layout/AppLayout';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import BusinessProfilePage from './pages/BusinessProfilePage';
import SalesManagementPage from './pages/SalesManagementPage';
import SalesAnalyticsPage from './pages/SalesAnalyticsPage';
import AiInsightsPage from './pages/AiInsightsPage';
import InfluencerDiscoveryPage from './pages/InfluencerDiscoveryPage';
import InfluencerShortlistPage from './pages/InfluencerShortlistPage';
import InfluencerNegotiationPage from './pages/InfluencerNegotiationPage';
import CampaignGeneratorPage from './pages/CampaignGeneratorPage';
import CampaignDetailsPage from './pages/CampaignDetailsPage';
import InstagramContentPage from './pages/InstagramContentPage';
import WhatsAppContentPage from './pages/WhatsAppContentPage';
import PosterGeneratorPage from './pages/PosterGeneratorPage';
import PosterGalleryPage from './pages/PosterGalleryPage';
import CampaignPerformancePage from './pages/CampaignPerformancePage';
import HindsightMemoryPage from './pages/HindsightMemoryPage';
import SettingsPage from './pages/SettingsPage';

export default function App() {
  return (
    <AuthProvider>
      <BusinessProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/profile" element={<BusinessProfilePage />} />
                <Route path="/sales" element={<SalesManagementPage />} />
                <Route path="/sales/analytics" element={<SalesAnalyticsPage />} />
                <Route path="/insights" element={<AiInsightsPage />} />
                <Route path="/influencers" element={<InfluencerDiscoveryPage />} />
                <Route path="/influencers/shortlist" element={<InfluencerShortlistPage />} />
                <Route path="/influencers/negotiation" element={<InfluencerNegotiationPage />} />
                <Route path="/campaigns" element={<CampaignGeneratorPage />} />
                <Route path="/campaigns/:campaignId" element={<CampaignDetailsPage />} />
                <Route path="/content/instagram" element={<InstagramContentPage />} />
                <Route path="/content/whatsapp" element={<WhatsAppContentPage />} />
                <Route path="/posters/generate" element={<PosterGeneratorPage />} />
                <Route path="/posters" element={<PosterGalleryPage />} />
                <Route path="/performance" element={<CampaignPerformancePage />} />
                <Route path="/memory" element={<HindsightMemoryPage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </BusinessProvider>
    </AuthProvider>
  );
}
