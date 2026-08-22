import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { Layout } from '../components/Layout';
import { HomePage } from '../pages/HomePage';
import { PlatformPage } from '../pages/PlatformPage';
import { InfoPage } from '../pages/InfoPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { ContactPage } from '../pages/ContactPage';

const AppPromotionPage = lazy(() => import('../pages/AppPromotionPage'));
const AdminAuthBoundary = lazy(() => import('../admin/AdminAuth').then(module => ({ default: module.AdminAuthBoundary })));
const AdminLoginPage = lazy(() => import('../admin/AdminLoginPage').then(module => ({ default: module.AdminLoginPage })));
const AdminLayout = lazy(() => import('../admin/AdminLayout').then(module => ({ default: module.AdminLayout })));
const AdminDashboard = lazy(() => import('../admin/AdminDashboard').then(module => ({ default: module.AdminDashboard })));
const AdminSettingsPage = lazy(() => import('../admin/AdminSettingsPage').then(module => ({ default: module.AdminSettingsPage })));
const AdminProvidersPage = lazy(() => import('../admin/AdminProvidersPage').then(module => ({ default: module.AdminProvidersPage })));
const AdminPagesPage = lazy(() => import('../admin/AdminPagesPage').then(module => ({ default: module.AdminPagesPage })));
const AdminAnalyticsPage = lazy(() => import('../admin/AdminObservabilityPages').then(module => ({ default: module.AdminAnalyticsPage })));
const AdminErrorsPage = lazy(() => import('../admin/AdminObservabilityPages').then(module => ({ default: module.AdminErrorsPage })));
const AdminAuditPage = lazy(() => import('../admin/AdminDataPages').then(module => ({ default: module.AdminAuditPage })));
const AdminDownloadsPage = lazy(() => import('../admin/AdminDataPages').then(module => ({ default: module.AdminDownloadsPage })));
const AdminMessagesPage = lazy(() => import('../admin/AdminDataPages').then(module => ({ default: module.AdminMessagesPage })));
const AdminSecurityPage = lazy(() => import('../admin/AdminDataPages').then(module => ({ default: module.AdminSecurityPage })));
const AdminSystemPage = lazy(() => import('../admin/AdminDataPages').then(module => ({ default: module.AdminSystemPage })));

const infoPages: Record<string, { title: string; summary: string }> = {
  about: { title: 'About 4K Visual', summary: 'A privacy-conscious web tool designed around responsible use and transparent availability.' },
  faq: { title: 'Frequently asked questions', summary: 'Answers about supported links, available formats, privacy, and responsible use.' },
  blog: { title: 'Blog', summary: 'Guides and product updates from 4K Visual.' },
  'privacy-policy': { title: 'Privacy policy', summary: 'How the website handles requests, diagnostics, consent, and retained information.' },
  'terms-of-service': { title: 'Terms of service', summary: 'The conditions governing access to and use of this website.' },
  'copyright-policy': { title: 'Copyright policy', summary: 'Use the service only for content you are legally permitted to download.' },
  'takedown-policy': { title: 'Takedown policy', summary: 'A clear process for rights holders to report material concerns.' },
  'cookie-policy': { title: 'Cookie policy', summary: 'Information about essential storage and optional consent-dependent services.' },
  'acceptable-use-policy': { title: 'Acceptable use policy', summary: 'No access-control bypasses, abusive automation, infringement, or unlawful use.' },
  disclaimer: { title: 'Disclaimer', summary: 'Availability varies by platform, source permissions, region, and technical constraints.' },
};

export function App() {
  return (
    <Suspense fallback={<div className="page-loading">Loading…</div>}>
      <Routes>
        <Route path="admin" element={<AdminAuthBoundary />}>
          <Route path="login" element={<AdminLoginPage />} />
          <Route element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="downloads" element={<AdminDownloadsPage />} />
            <Route path="analytics" element={<AdminAnalyticsPage />} />
            <Route path="downloader" element={<AdminSettingsPage section="downloader" />} />
            <Route path="providers" element={<AdminProvidersPage />} />
            <Route path="content/pages" element={<AdminPagesPage />} />
            <Route path="messages" element={<AdminMessagesPage />} />
            <Route path="errors" element={<AdminErrorsPage />} />
            <Route path="seo" element={<AdminSettingsPage section="seo" />} />
            <Route path="monetization" element={<AdminSettingsPage section="monetization" />} />
            <Route path="external-app" element={<AdminSettingsPage section="externalApp" />} />
            <Route path="navigation" element={<AdminSettingsPage section="navigation" />} />
            <Route path="settings" element={<AdminSettingsPage section="general" />} />
            <Route path="contact-settings" element={<AdminSettingsPage section="contact" />} />
            <Route path="analytics-settings" element={<AdminSettingsPage section="analytics" />} />
            <Route path="appearance" element={<AdminSettingsPage section="appearance" />} />
            <Route path="pwa" element={<AdminSettingsPage section="pwa" />} />
            <Route path="maintenance" element={<AdminSettingsPage section="maintenance" />} />
            <Route path="security" element={<AdminSecurityPage />} />
            <Route path="audit" element={<AdminAuditPage />} />
            <Route path="system" element={<AdminSystemPage />} />
          </Route>
        </Route>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="instagram-video-downloader" element={<PlatformPage platform="instagram" />} />
          <Route path="facebook-video-downloader" element={<PlatformPage platform="facebook" />} />
          <Route path="tiktok-video-downloader" element={<PlatformPage platform="tiktok" />} />
          <Route path="youtube-video-downloader" element={<PlatformPage platform="youtube" />} />
          <Route path="app" element={<AppPromotionPage />} />
          <Route path="contact" element={<ContactPage />} />
          {Object.entries(infoPages).map(([path, page]) => <Route key={path} path={path} element={<InfoPage {...page} />} />)}
          <Route path="blog/:slug" element={<InfoPage title="Article unavailable" summary="This article has not been published." />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
