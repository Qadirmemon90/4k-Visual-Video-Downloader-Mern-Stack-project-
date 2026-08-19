import { BarChart3, ShieldCheck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { usePublicConfig } from './public-config';

declare global {
  interface Window {
    dataLayer?: unknown[][];
    gtag?: (...args: unknown[]) => void;
  }
}

const consentKey = '4k-visual-analytics-consent';
let analyticsActive = false;

function initializeAnalytics(measurementId: string) {
  window.dataLayer ??= [];
  window.gtag ??= (...args: unknown[]) => { window.dataLayer!.push(args); };
  if (!document.querySelector(`script[data-ga4="${measurementId}"]`)) {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    script.dataset.ga4 = measurementId;
    document.head.append(script);
    window.gtag('js', new Date());
    window.gtag('config', measurementId, { send_page_view: false, anonymize_ip: true });
  }
  analyticsActive = true;
}

export function trackAnalyticsEvent(name: string, parameters: Record<string, string | number | boolean> = {}) {
  if (analyticsActive) window.gtag?.('event', name, parameters);
}

export function AnalyticsManager() {
  const location = useLocation();
  const config = usePublicConfig().data;
  const [consent, setConsent] = useState<'accepted' | 'rejected' | null>(() => {
    const value = localStorage.getItem(consentKey);
    return value === 'accepted' || value === 'rejected' ? value : null;
  });
  const analytics = config?.analytics;
  const validMeasurementId = Boolean(analytics?.measurementId && /^G-[A-Z0-9]+$/i.test(analytics.measurementId));
  const allowed = Boolean(analytics?.enabled && validMeasurementId && (!analytics.consentRequired || consent === 'accepted'));

  useEffect(() => {
    if (allowed && analytics?.measurementId) initializeAnalytics(analytics.measurementId);
  }, [allowed, analytics?.measurementId]);

  useEffect(() => {
    if (!allowed) return;
    trackAnalyticsEvent('page_view', { page_path: `${location.pathname}${location.search}`, page_title: document.title });
  }, [allowed, location.pathname, location.search]);

  if (!analytics?.enabled || !validMeasurementId || !analytics.consentRequired || consent) return null;
  return <aside className="consent-banner" aria-label="Analytics consent"><BarChart3/><div><b>Privacy-friendly analytics choice</b><span>Allow anonymous Google Analytics data so we can improve speed, reliability, and download flow.</span></div><button className="secondary-button" onClick={() => { localStorage.setItem(consentKey, 'rejected'); setConsent('rejected'); }}><X/>Reject</button><button className="primary-button" onClick={() => { localStorage.setItem(consentKey, 'accepted'); setConsent('accepted'); }}><ShieldCheck/>Allow</button></aside>;
}
